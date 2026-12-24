"use strict";

/**
 * dev-spec-driven engine — the release report (1.64): what a client reads when a version comes out, in plain words, with three views —
 * this version · since the last report · since the beginning. spec_export {format: "release"} · `dev-spec release [version]` · /spec-report release.
 *
 * One hand-written file per version, .specs/exports/releases/<version>/notes.md, is the only record (committed, no key in roadmap.json):
 *
 *   # <Project> <version> — <YYYY-MM-DD>
 *   _Since: <YYYY-MM-DD>_      only when the user gave one: what shipped before it need not be told, here and in the versions after
 *                              (all: from the beginning again; none anywhere: from the beginning)
 *   _Reported: <YYYY-MM-DD> (<n>)_   stamped with the first report.html, the n-th one made: "the last report" of what comes after
 *   <the summary>
 *   ## New · ## Improved · ## Fixed      - **Title** — plain words _Feature: slug_
 *   ## Internal only                     - slug — shipped, and nothing the client would notice
 *
 * report.html is generated from it (offline, one file, the demo's video inside) and git-ignored. The report is refused while the notes
 * hold a TODO, leave out something that shipped and NO version tells (however long ago: nothing falls between two versions), or name what
 * has not shipped — and while an earlier version, which it tells again, does: a client is never told of what is not there.
 *
 * Part of the engine behind mcp/lib/spec.js (the facade) — the lazy tier (engine/index.js LAZY).
 * docs/maintainers/templates-imports-exports.md → The release report.
 */
const path = require("path");
const i18n = require("../i18n.js");
// Owned by other engine modules — used at call time only; engine/index.js links them once every module has loaded.
let specsRoot, projectLang, normalizeLang, existsRaw, readContained, readDirCached, readBytes, specsWriteContained, writeFileAtomic, writeIfAbsent,
  isGeneratedOrAbsent, isFeatureFolder, withRoadmapLock, today, dayOf, stripHtmlComments, htmlEsc, changelogData, expInline, mdPlainText, oneLiner,
  EXPORT_DIR, EXPORT_CSS, EXPORT_JS;
function __link(E) { ({ specsRoot, projectLang, normalizeLang, existsRaw, readContained, readDirCached, readBytes, specsWriteContained, writeFileAtomic, writeIfAbsent,
  isGeneratedOrAbsent, isFeatureFolder, withRoadmapLock, today, dayOf, stripHtmlComments, htmlEsc, changelogData, expInline, mdPlainText, oneLiner,
  EXPORT_DIR, EXPORT_CSS, EXPORT_JS } = E); }

const RELEASES_DIR = "releases";
const NOTES = "notes.md", REPORT = "report.html";
const KINDS = ["new", "improved", "fixed"];
const DEMO_MAX = 24 * 1024 * 1024; // a bigger video stays beside the report
const RE_VERSION = /^[\p{L}\p{N}][\p{L}\p{N}._+-]{0,59}$/u;
const RE_RESERVED = /^(?:con|prn|aux|nul|com\d|lpt\d)(?:\.|$)/i;
const RE_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const RE_MARKER = /\s*_{1,2}Features?:\s*`?([^_`]*)`?_{1,2}/gi;
// a draft's mark — not the Spanish or Portuguese word in capitals ("Ahora TODO el equipo…")
const RE_TODO = /\bTODO\b(?!\s+(?:el|lo|o|un|um|su|seu|meu|tu|mi|nuestro|nosso|este|esto|isto|ese|eso|esse|isso|aquel|aquele|aquello|aquilo)(?![\p{L}\p{N}]))/u;
const RE_HEAD = /^\s*_(Since|Reported):\s*(\S+?)(?:\s+\((\d{1,6})\))?_\s*$/i;
const RE_JARGON = /\b(?:US-?\d+|AC-?\d+|FR-?\d+|NFR-?\d+|T-\d+)\b|`|\.specs\b/;
// Every language's heading of each section: notes written in one stay readable when the project's language changes.
const HEADINGS = { new: ["new", "novidades", "novedades"], improved: ["improved", "melhorias", "mejoras"], fixed: ["fixed", "correcoes", "correcciones"], internal: ["internal only", "so interno", "solo interno"] };
const fold = (s) => String(s).normalize("NFD").replace(/\p{M}+/gu, "").toLowerCase().replace(/[\s:*_]+/g, " ").trim();

// "v1.2.0" is 1.2.0. → the folder name | null
function versionName(v) {
  const s = String(v == null ? "" : v).normalize("NFC").trim().replace(/^v(?=\d)/i, "");
  return RE_VERSION.test(s) && !/\.$/.test(s) && !RE_RESERVED.test(s) ? s : null;
}
// A real calendar day → itself | null.
function dayName(s) {
  const m = RE_DAY.exec(String(s == null ? "" : s).trim());
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? m[0] : null;
}
// The last instant BEFORE a local day: changelogData's window takes what comes after it.
const beforeDay = (day) => { const [y, m, d] = day.split("-").map(Number); return new Date(y, m - 1, d).getTime() - 1; };

// notes.md → { name, date, since, reported, summary, items: {new, improved, fixed: [{title, text, features}]}, internal: [slug], bad: [{code, line, text}] }
function parseNotes(text, version) {
  const out = { name: null, date: null, since: null, reported: null, report: null, summary: "", items: { new: [], improved: [], fixed: [] }, internal: [], bad: [] };
  const summary = [];
  let section = null, item = null, seenTitle = false;
  const close = () => {
    if (!item) return;
    const raw = item.text.replace(/\s+/g, " ").trim();
    if (section === "internal") { // `- slug — why`, or a drafted line moved here with its marker
      const marked = [...raw.matchAll(RE_MARKER)].map((m) => m[1]);
      out.internal.push(...(marked.length ? marked.join(",") : raw.split(/\s[—–-]\s/)[0]).split(",").map((s) => s.trim().replace(/^`|`$/g, "")).filter(Boolean));
    }
    else {
      const features = [];
      const body = raw.replace(RE_MARKER, (_, l) => { features.push(...l.split(",").map((s) => s.trim()).filter(Boolean)); return ""; }).trim();
      const m = /^\*\*(.+?)\*\*\s*(?:[—–:-]\s*)?(.*)$/.exec(body);
      out.items[section].push({ title: m ? m[1].trim() : "", text: (m ? m[2] : body).trim(), features, line: item.line });
    }
    item = null;
  };
  stripHtmlComments(String(text)).split(/\r?\n/).forEach((l, i) => {
    const line = i + 1;
    const h = /^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/.exec(l);
    if (h) {
      close();
      if (h[1].length === 1 && !seenTitle) {
        seenTitle = true;
        const m = /^(.*?)\s+[—–-]+\s+(\d{4}-\d{2}-\d{2})$/.exec(h[2]);
        if (m) {
          out.date = dayName(m[2]);
          for (const v of [" v" + version, " " + version]) if (!out.name && m[1].toLowerCase().endsWith(v.toLowerCase())) out.name = m[1].slice(0, -v.length).trim() || null;
        }
        return;
      }
      section = Object.keys(HEADINGS).find((k) => HEADINGS[k].includes(fold(h[2]))) || "?";
      if (section === "?") out.bad.push({ code: "section", line, text: h[2] });
      return;
    }
    if (!l.trim()) return close();
    if (section === "?") return;
    if (section === null) {
      const m = RE_HEAD.exec(l);
      if (!m) return void summary.push(l.trim());
      const key = m[1].toLowerCase(), day = key === "since" && /^all$/i.test(m[2]) ? "all" : dayName(m[2]);
      if (key === "reported" && m[3]) out.report = Number(m[3]);
      if (day) out[key] = day; else out.bad.push({ code: "day", line, text: l.trim() });
      return;
    }
    const b = /^\s{0,3}[-*+]\s+(.*)$/.exec(l);
    if (b) { close(); item = { text: b[1], line }; } else if (item) item.text += " " + l.trim(); else out.bad.push({ code: "item", line, text: l.trim() });
  });
  close();
  out.summary = summary.join(" ").trim();
  if (!out.name || !out.date) out.bad.unshift({ code: "title", line: 1, text: "" });
  return out;
}

const releasesRoot = (projectDir) => path.join(specsRoot(projectDir), EXPORT_DIR, RELEASES_DIR);
// A version's number, compared as people read it: 1.9 before 1.10, 1.0.0-rc.1 before 1.0.0 before 1.0.0-hotfix.
const RE_BEFORE = /^[-._]?(?:alpha|beta|rc|pre|preview|dev|snapshot|canary|next|[ab](?=\d))/i;
function compareVersions(a, b) {
  const natural = (x, y) => {
    const p = (s) => s.toLowerCase().match(/\d+|\D+/g) || [], xs = p(x), ys = p(y);
    for (let i = 0; i < Math.max(xs.length, ys.length); i++) {
      const s = xs[i], t = ys[i];
      if (s === undefined || t === undefined) return s === undefined ? -1 : 1;
      if (s === t) continue;
      const n = [s, t].map((w) => (/^\d/.test(w) ? w.replace(/^0+(?=\d)/, "") : null));
      if (n[0] === null || n[1] === null) return s < t ? -1 : 1;
      if (n[0] !== n[1]) return n[0].length !== n[1].length ? n[0].length - n[1].length : n[0] < n[1] ? -1 : 1;
    }
    return 0;
  };
  const parts = (v) => { const m = /^(\d+(?:\.\d+)*)(.*)$/s.exec(v); return m && { core: m[1].split("."), rest: m[2], rank: !m[2] ? 0 : RE_BEFORE.test(m[2]) ? -1 : 1 }; };
  const x = parts(a), y = parts(b);
  if (!x || !y) return natural(a, b) || (a < b ? -1 : a > b ? 1 : 0);
  for (let i = 0; i < Math.max(x.core.length, y.core.length); i++) { const c = natural(x.core[i] || "0", y.core[i] || "0"); if (c) return c; }
  return x.rank - y.rank || natural(x.rest, y.rest) || (a < b ? -1 : a > b ? 1 : 0);
}
// Every version that has notes, oldest first (by date, then by version number) + the ones whose title line cannot be read.
function releaseVersions(projectDir) {
  const root = releasesRoot(projectDir);
  const versions = [], unreadable = [];
  for (const e of readDirCached(root) || []) {
    if (!e.isDirectory() || versionName(e.name) !== e.name) continue;
    const text = readContained(projectDir, path.join(root, e.name, NOTES));
    if (text == null) continue;
    const n = parseNotes(text, e.name);
    if (n.date) versions.push({ version: e.name, ...n, text }); else unreadable.push(e.name);
  }
  versions.sort((a, b) => (a.date !== b.date ? (a.date < b.date ? -1 : 1) : compareVersions(a.version, b.version)));
  // each report has a number of its own: notes begun as a copy of the last ones carry its mark, and were told to nobody yet
  const seen = new Map();
  for (const v of versions) if (v.reported && v.report) { if (seen.has(v.report)) { v.twin = seen.get(v.report); v.reported = null; v.report = null; } else seen.set(v.report, v.version); }
  return { versions, unreadable };
}
const namedIn = (v) => [...KINDS.flatMap((k) => v.items[k].flatMap((x) => x.features)), ...v.internal];
const countsOf = (list) => Object.fromEntries(KINDS.map((k) => [k, list.reduce((s, v) => s + v.items[k].length, 0)]));

// From which day on what shipped must be told, for the last of `list`: its own _Since:_, else the nearest version's before it → a day | null.
function sinceOf(list) {
  const v = list.slice().reverse().find((x) => x.since);
  return v && v.since !== "all" ? v.since : null;
}
// The day a version was really told: a report made before the date in its title told nothing that came after.
const toldOn = (v) => (v.reported && v.reported < v.date ? v.reported : v.date);
// A feature shipped, changed after that and delivered again: does some version tell the change? c: when it was opened, e: the feature's entry
// → false | true | the version that named it while it was still open: only its writer knows whether that line told it
function changeTold(c, e, others) {
  const opened = dayOf(c.at), done = dayOf(e.at);
  let early = null;
  const told = others.some((v) => {
    if (!namedIn(v).includes(c.feature)) return false;
    const day = toldOn(v), asChange = v.internal.includes(c.feature) || ["improved", "fixed"].some((k) => v.items[k].some((x) => x.features.includes(c.feature)));
    if (day > done || (asChange && day === done)) return true;
    if (asChange && day > opened) early = v.version;
    return false;
  });
  return told || early || false;
}
// What shipped from `since` (a day, or null) and no version of `others` tells: [{feature, title, kind, at, summary?, rootCause?}], oldest first
// + early: the changes a version named before they were delivered, [{feature, version, at}].
function untold(projectDir, since, others) {
  const all = changelogData(projectDir, null, undefined, true);
  const shipped = new Map([...all.added, ...all.changed.changes, ...all.fixed].map((e) => [e.feature, e]));
  const d = since ? changelogData(projectDir, beforeDay(since)) : all;
  const told = new Set(others.flatMap(namedIn));
  const fact = (e, kind) => ({ feature: e.feature, title: e.title, kind, at: e.at, ...(e.summary ? { summary: oneLiner(e.summary, 400) } : {}), ...(e.rootCause ? { rootCause: e.rootCause } : {}) });
  const out = [...d.added.map((e) => fact(e, "new")), ...d.changed.changes.map((e) => fact(e, "improved")), ...d.fixed.map((e) => fact(e, "fixed"))].filter((e) => !told.has(e.feature));
  const early = [];
  for (const c of all.changed.changeRequests) { // a change made after the feature shipped, and delivered since
    const e = shipped.get(c.feature);
    if (!e || c.at <= e.firstAt) continue;
    if (e.at < c.at) { e.open = true; continue; }
    if ((since && dayOf(e.at) < since) || out.some((x) => x.feature === c.feature)) continue;
    const by = changeTold(c, e, others);
    // said until a report is made that could have told it
    if (typeof by === "string" && !early.some((x) => x.feature === c.feature) && !others.some((v) => v.reported && toldOn(v) >= dayOf(e.at))) early.push({ feature: c.feature, version: by, at: e.at });
    if (by) continue;
    out.push({ feature: c.feature, title: e.title, kind: "improved", at: e.at, ...(c.acs && c.acs.length ? { summary: oneLiner(c.acs.map((x) => x.text).join(" · "), 400) } : {}) });
  }
  return { facts: out.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0)), shipped, early };
}

// "24 de dezembro de 2026" — a day as the client reads it.
const dayText = (lang, day) => new Intl.DateTimeFormat({ en: "en-GB", pt: "pt-PT" }[lang] || lang, { dateStyle: "long", timeZone: "UTC" }).format(new Date(day + "T00:00:00Z"));
// The notes with their _Reported:_ line, under the title and its _Since:_ line — the file's own line ends kept.
function stampReported(text, day, n) {
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const lines = text.split(/\r?\n/).filter((l, i, all) => !(RE_HEAD.test(l) && /^\s*_R/i.test(l) && !all.slice(0, i).some((x) => /^\s{0,3}##/.test(x)))); // a copied mark goes
  let k = lines.findIndex((l) => /^\s{0,3}#\s/.test(l));
  for (let j = k + 1; j < lines.length && (!lines[j].trim() || /^\s*_Since:/i.test(lines[j])); j++) if (lines[j].trim()) k = j;
  lines.splice(k + 1, 0, ...(/^\s*_Since:/i.test(lines[k]) ? [] : [""]), `_Reported: ${day} (${n})_`);
  return lines.join(eol);
}

function draftNotes(R, name, version, date, since, facts) { // since: only what the user asked for
  const H = R.sections;
  let md = `# ${name} ${version} — ${date}\n\n${since ? `_Since: ${since}_\n\n` : ""}<!-- ${R.hint} -->\n\n${R.todoSummary}\n`;
  for (const k of KINDS) md += `\n## ${H[k]}\n\n` + facts.filter((f) => f.kind === k).map((f) => `- **${mdPlainText(f.title).replace(/[*_]/g, "")}** — ${R.todoItem[k]} _Feature: ${f.feature}_\n`).join("");
  return md + `\n## ${H.internal}\n\n<!-- ${R.internalHint} -->\n`;
}

// What is wrong in the text itself, whatever else shipped → [{ code, text }]. known(slug): is there such a feature?
// told: an earlier version, already the client's or skipped by them: with nothing in it for them (internal lines alone) it holds nothing back
function textProblems(v, R, known, told) {
  const problems = [];
  const add = (code, ...a) => problems.push({ code, text: R.check[code](...a) });
  for (const b of v.bad) add(b.code, b.line, b.text);
  const lines = KINDS.flatMap((k) => v.items[k]);
  if (told && !lines.length) return problems; // nor is it on the page
  if (!v.summary || RE_TODO.test(v.summary)) add("summary");
  for (const x of lines) {
    if (!x.title || !x.text || RE_TODO.test(x.title + " " + x.text)) add("todo", x.line, x.title);
    const m = /(?<![\p{L}\p{N}])([_*]{0,2})Features?\s*:\s*`?([\p{L}\p{N}-]+)/iu.exec(x.title + " " + x.text); // the client would read it
    if (m && (m[1] || known(m[2]))) add("marker", x.line, m[2]);
  }
  if (!lines.length) add("empty");
  return problems;
}
// What keeps the notes from being a report (problems) and what the writer should look at (warnings), each { code, text, … }.
function checkNotes(v, facts, shipped, R, known) {
  const problems = textProblems(v, R, known), warnings = [];
  const add = (to, code, ...a) => to.push({ code, text: R.check[code](...a) });
  const lines = KINDS.flatMap((k) => v.items[k]);
  const named = new Set(namedIn(v));
  // a report was made only once nothing was missing: what shipped after it is the next version's to tell
  const missing = v.reported ? [] : facts.filter((f) => dayOf(f.at) <= v.date && !named.has(f.feature));
  for (const f of missing) add(problems, "missing", f.feature, f.title);
  for (const s of named) if (!shipped.has(s)) add(problems, "not-shipped", s); else if (shipped.get(s).open && !v.reported) add(warnings, "unfinished", s);
  const later = v.reported ? [] : facts.filter((f) => dayOf(f.at) > v.date && !named.has(f.feature));
  if (later.length) add(warnings, "later", later.map((f) => f.feature).join(", "), v.date);
  for (const x of [{ title: "", text: v.summary, line: 0 }, ...lines]) { const m = RE_JARGON.exec(x.title + " " + x.text); if (m) add(warnings, "jargon", x.title || x.text.slice(0, 40), m[0]); }
  return { problems, warnings, missing };
}

const REPORT_CSS = `
h2{color:var(--text)} .kicker{color:var(--muted)}
.sum{font-size:1.12rem;margin:18px 0 6px} video{width:100%;border-radius:14px;border:1px solid var(--border);background:#000;margin:14px 0 4px}
.chap{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 10px;padding:0} .chap button{font-size:.8rem}
[role=tablist]{display:flex;flex-wrap:wrap;gap:8px;margin:26px 0 4px} [role=tab][aria-selected=true]{background:var(--brand);border-color:var(--brand);color:#fff}
.view[hidden]{display:none} .lead{margin:6px 0 0} .card{background:var(--bg2);border:1px solid var(--border);border-radius:12px;padding:12px 16px;margin:10px 0}
.card b{display:block;font-size:1.02rem} .card p{margin:4px 0 0} .tag{float:right;margin-left:10px;color:var(--muted);font-size:.78rem}
.nums{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin:14px 0} .nums div{background:var(--bg2);border:1px solid var(--border);border-radius:12px;padding:12px 14px} .nums b{display:block;font-size:1.7rem;color:var(--accent2);line-height:1.1}
.ver{border-left:3px solid var(--brand);padding:2px 0 2px 16px;margin:18px 0} .ver h3{margin:0 0 4px}
@media print{ .card,.ver li{break-inside:avoid} video,.chap{display:none} }`;
const REPORT_JS = `(function(){
  var t=[].slice.call(document.querySelectorAll("[role=tab]")), v=[].slice.call(document.querySelectorAll(".view")), m=document.querySelector("video");
  function pick(i, f){ t.forEach(function(b,k){ b.setAttribute("aria-selected", String(k===i)); b.tabIndex=k===i?0:-1; v[k].hidden=k!==i; }); if (f) t[i].focus(); }
  t.forEach(function(b,i){ b.addEventListener("click", function(){ pick(i); }); b.addEventListener("keydown", function(e){
    var d=e.key==="ArrowRight"?1:e.key==="ArrowLeft"?-1:0; if (d) { e.preventDefault(); pick((i+d+t.length)%t.length, true); } }); });
  if (t.length) { document.querySelector("[role=tablist]").hidden=false; pick(0); }
  if (m) { m.addEventListener("error", function(){ m.hidden=true; }, true);
    [].forEach.call(document.querySelectorAll("[data-at]"), function(b){ b.addEventListener("click", function(){ m.currentTime=Number(b.getAttribute("data-at")); m.play(); m.scrollIntoView({block:"nearest"}); }); }); }
})();`;

// The video and a button per step of it. src: made here (a data: URI, or demo.mp4 / demo.webm), never the user's text.
const videoHtml = (src, steps) => `<video controls preload="metadata" playsinline src="${src}"></video>\n` +
  (steps.length ? `<div class="chap no-print">${steps.map((s) => `<button class="btn" type="button" data-at="${Number(s.at)}">${htmlEsc(s.say)}</button>`).join("")}</div>\n` : "");

// p: { v, last: [versions since the last report], all: [versions up to this one], lastReported, before: [titles], demo, lang }
function reportHtml(p) {
  const M = i18n.msg(p.lang), X = M.stakeholderExport, R = M.releaseReport;
  const { v } = p;
  const day = (d) => dayText(p.lang, d);
  const cards = (list, tag) => KINDS.map((k) => {
    const xs = list.slice().reverse().flatMap((r) => r.items[k].map((x) => ({ ...x, version: r.version })));
    return xs.length ? `<h3>${htmlEsc(R.sections[k])}</h3>\n` + xs.map((x) => `<div class="card">${tag ? `<span class="tag">${htmlEsc(x.version)}</span>` : ""}<b>${expInline(x.title)}</b><p>${expInline(x.text)}</p></div>`).join("\n") : "";
  }).filter(Boolean).join("\n");
  const c = countsOf(p.all);
  const nums = [[p.all.length, R.numVersions(p.all.length)], ...KINDS.map((k) => [c[k], R.sections[k]])];
  const timeline = p.all.slice().reverse().map((r) => `<div class="ver"><h3>${htmlEsc(r.version)} <span class="lead">· ${htmlEsc(day(r.date))}</span></h3>${r.summary ? `<p>${expInline(r.summary)}</p>` : ""}<ul>\n` +
    KINDS.flatMap((k) => r.items[k].map((x) => `<li>${expInline(x.title)}</li>`)).join("\n") + "\n</ul></div>").join("\n");
  const views = [
    [R.views.version, "", cards([v], false)],
    [R.views.last, p.lastReported ? R.sinceReport(p.lastReported.version, day(p.lastReported.date), p.last.length) : R.firstReport, cards(p.last, p.last.length > 1)],
    [R.views.all, R.sinceStart(day(p.all[0].date)), `<div class="nums">${nums.map(([n, l]) => `<div><b>${n}</b>${htmlEsc(l)}</div>`).join("")}</div>\n${timeline}` +
      (p.before.length ? `\n<h3>${htmlEsc(R.before)}</h3>\n<ul>\n${p.before.map((t) => `<li>${expInline(t)}</li>`).join("\n")}\n</ul>` : "")],
  ];
  const d = p.demo;
  const video = !d ? "" : `<h2>${htmlEsc(R.demo)}</h2>\n` + videoHtml(d.src, d.steps);
  const autogen = R.autogen(v.version);
  return `<!doctype html>
<!-- ${htmlEsc(autogen)} -->
<html lang="${normalizeLang(p.lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; media-src 'self' data: file:">
<title>${htmlEsc(v.name)} ${htmlEsc(v.version)} — ${htmlEsc(R.kicker)}</title>
<style>
${EXPORT_CSS}${REPORT_CSS}
</style>
</head>
<body><div class="wrap">
<header><div class="top">
<div><div class="kicker">${htmlEsc(R.kicker)}</div><h1>${htmlEsc(v.name)} ${htmlEsc(v.version)}</h1><div class="lead">${htmlEsc(day(v.date))}</div></div>
<span class="spacer"></span>
<div class="no-print"><button class="btn" id="tg" type="button" aria-label="${htmlEsc(X.theme)}">◐ ${htmlEsc(X.theme)}</button> <button class="btn" id="pr" type="button">⎙ ${htmlEsc(X.print)}</button></div>
</div></header>
<main>
<p class="sum">${expInline(v.summary)}</p>
${video}<div role="tablist" class="no-print" hidden>${views.map(([t], i) => `<button class="btn" type="button" role="tab" id="t${i}" aria-controls="v${i}">${htmlEsc(t)}</button>`).join(" ")}</div>
${views.map(([t, lead, body], i) => `<section class="view" id="v${i}" role="tabpanel" aria-labelledby="t${i}">\n<h2>${htmlEsc(t)}</h2>\n${lead ? `<p class="lead">${htmlEsc(lead)}</p>\n` : ""}${body}\n</section>`).join("\n")}
</main>
</div>
<script>
${EXPORT_JS}
${REPORT_JS}
</script>
</body>
</html>
`;
}

// `dev-spec demo`'s page: the recording alone. src: a data: URI (one file to send), or the video's name beside the page.
function demoHtml(manifest, src, lang) {
  const M = i18n.msg(lang), R = M.releaseReport;
  return `<!doctype html>
<html lang="${normalizeLang(lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; media-src 'self' data: file:">
<title>${htmlEsc(manifest.title)}</title>
<style>
${EXPORT_CSS}${REPORT_CSS}
</style>
</head>
<body><div class="wrap">
<header><div class="top"><div><div class="kicker">${htmlEsc(R.demo)}</div><h1>${htmlEsc(manifest.title)}</h1><div class="lead">${htmlEsc(manifest.intro || "")}</div></div>
<span class="spacer"></span><div class="no-print"><button class="btn" id="tg" type="button">◐ ${htmlEsc(M.stakeholderExport.theme)}</button></div></div></header>
<main>
${videoHtml(src, manifest.steps)}</main>
</div>
<script>
${EXPORT_JS}
${REPORT_JS}
</script>
</body>
</html>
`;
}

// The demo recorded beside the notes (`dev-spec demo … --release <version>`): its video inside the page, or beside it when it is big.
function demoOf(projectDir, dir) {
  let m = null;
  try { m = JSON.parse(readContained(projectDir, path.join(dir, "demo.json")) || "null"); } catch { return null; }
  if (!m || (m.video !== "demo.mp4" && m.video !== "demo.webm")) return null;
  const steps = (Array.isArray(m.steps) ? m.steps : []).filter((s) => s && typeof s.say === "string" && Number.isFinite(s.at)).map((s) => ({ say: s.say, at: s.at }));
  const buf = readBytes(path.join(dir, m.video), DEMO_MAX);
  if (!buf && !existsRaw(path.join(dir, m.video))) return null;
  return { video: m.video, embedded: !!buf, steps, src: buf ? `data:video/${m.video.slice(5)};base64,${buf.toString("base64")}` : m.video };
}

// spec_export {format: "release", version?, since?, write?}. No version: the versions, and what shipped that no version tells.
// stage: "draft" (no notes yet — write makes them) · "fill" (something is missing: problems) · "ready" · "written" (report.html).
function releaseReport(projectDir, opts = {}) {
  const lang = projectLang(projectDir);
  const M = i18n.msg(lang), R = M.releaseReport;
  const root = specsRoot(projectDir);
  if (!existsRaw(root)) return { ok: false, error: M.err.noSpecs(root) };
  const { versions, unreadable } = releaseVersions(projectDir);
  const earlyText = (list) => list.map((x) => ({ code: "early", text: R.check.early(x.feature, x.version) }));
  const twice = versions.filter((x) => x.twin).map((x) => ({ code: "twice", text: R.check.twice(x.twin, x.version) }));
  const view = (v) => ({ version: v.version, date: v.date, reported: v.reported, counts: countsOf([v]) });
  if (opts.version == null || String(opts.version).trim() === "") {
    const { facts, early } = untold(projectDir, sinceOf(versions), versions);
    return { ok: true, lang, stage: "list", versions: versions.map(view), untold: facts, ...(early.length + twice.length ? { warnings: [...twice, ...earlyText(early)] } : {}), ...(unreadable.length ? { unreadable } : {}) };
  }
  const version = versionName(opts.version);
  if (!version) return { ok: false, error: R.badVersion(String(opts.version)) };
  let since = null;
  const everything = String(opts.since == null ? "" : opts.since).trim().toLowerCase() === "all"; // from the beginning, as changelog's
  if (opts.since != null && String(opts.since).trim() !== "" && !everything) {
    since = dayName(opts.since);
    if (!since) return { ok: false, error: R.badSince(String(opts.since)) };
  }
  const dir = path.join(releasesRoot(projectDir), version);
  const notes = path.join(dir, NOTES), report = path.join(dir, REPORT);
  const rel = (f) => path.relative(path.resolve(projectDir), f).split(path.sep).join("/");
  if (["requirements.md", ".state.json"].some((n) => existsRaw(path.join(root, EXPORT_DIR, n)))) return { ok: false, error: M.stakeholderExport.exportsIsFeature(".specs/" + EXPORT_DIR + "/") };
  for (const f of [notes, report]) if (!specsWriteContained(projectDir, f)) return { ok: false, error: M.stakeholderExport.exportsLinked(rel(f)) };
  const res = { ok: true, lang, version, notes, file: report, wrote: false };
  const warnUnread = unreadable.filter((u) => u !== version).map((u) => ({ code: "unreadable", text: R.check.unreadable(u) }));

  if (unreadable.includes(version)) return { ...res, ok: false, stage: "fill", problems: [{ code: "title", text: R.check.title() }], warnings: warnUnread, error: R.notReady(1) };
  const at = versions.findIndex((v) => v.version === version);
  if (at < 0) { // the draft: what shipped and is told nowhere, each a line to write
    const prev = versions[versions.length - 1] || null;
    const from = since || (everything ? null : sinceOf(versions));
    const { facts, early } = untold(projectDir, from, versions);
    const name = (prev && prev.name) || path.basename(path.resolve(projectDir));
    const out = { ...res, stage: "draft", since: from, facts, warnings: [...earlyText(early), ...warnUnread] };
    if (!opts.write) return out;
    return withRoadmapLock(projectDir, () => {
      if (existsRaw(notes)) return { ...out, ok: false, error: R.exists(rel(notes)) }; // another session drafted it meanwhile
      writeIfAbsent(path.join(releasesRoot(projectDir), ".gitignore"), `*/${REPORT}\n*/demo*\n`);
      writeFileAtomic(notes, draftNotes(R, name, version, today(), since || (everything && sinceOf(versions) ? "all" : null), facts));
      return { ...out, wrote: true };
    });
  }

  const v = versions[at];
  const earlier = versions.slice(0, at), upTo = versions.slice(0, at + 1);
  const known = (slug) => versionName(slug) === slug && isFeatureFolder(slug, root) && existsRaw(path.join(root, slug));
  const { facts, shipped, early } = untold(projectDir, sinceOf(upTo), versions.filter((x) => x !== v));
  const { problems, warnings, missing } = checkNotes(v, facts, shipped, R, known);
  const named = new Set(namedIn(v));
  if (!v.reported) warnings.push(...earlyText(early.filter((x) => !named.has(x.feature) && dayOf(x.at) <= v.date)));
  for (const x of earlier) { // told again in this report, under "since the last report" or "since the beginning"
    const bad = [...textProblems(x, R, known, true), ...(x.reported ? [] : namedIn(x).filter((s) => !shipped.has(s)).map((s) => ({ text: R.check["not-shipped"](s) })))];
    if (bad.length) problems.push({ code: "earlier", version: x.version, text: R.check.earlier(x.version, bad.length, bad[0].text) });
  }
  if (at > 0 && v.since && v.since !== "all") { // the user's own choice: said, never silent
    const gone = untold(projectDir, sinceOf(earlier), versions).facts.filter((f) => dayOf(f.at) < v.since).map((f) => f.feature);
    if (gone.length) warnings.push({ code: "skipped", text: R.check.skipped(gone.join(", "), v.since) });
  }
  warnings.push(...twice);
  if (since || everything) warnings.push({ code: "since", text: R.check.since(rel(notes)) });
  // The last report: of the newest earlier version whose report was made before this one's (its number) — written again, a report says the same
  const order = (x) => (x.reported ? x.report || 0 : Infinity);
  const covered = earlier.reduce((k, x, i) => (x.reported && order(x) <= order(v) ? i : k), -1);
  const theirs = (list) => list.filter((x) => x === v || KINDS.some((k) => x.items[k].length)); // a version of internal lines alone is not the client's
  const all = theirs(upTo), last = theirs(upTo.slice(covered + 1)), lastReported = covered < 0 ? null : { version: earlier[covered].version, date: earlier[covered].date };
  const demo = demoOf(projectDir, dir);
  if (demo && !demo.embedded) warnings.push({ code: "demo-big", text: R.check["demo-big"](demo.video) });
  Object.assign(res, { name: v.name, date: v.date, since: v.since, reported: v.reported, lastReported, counts: { version: countsOf([v]), last: countsOf(last), all: countsOf(all) },
    demo: demo ? { video: demo.video, embedded: demo.embedded } : null, problems, warnings: [...warnings, ...warnUnread], ...(missing.length ? { facts: missing } : {}) });
  if (problems.length) return { ...res, stage: "fill", ...(opts.write ? { ok: false, error: R.notReady(problems.length) } : {}) };
  if (!opts.write) return { ...res, stage: "ready" };
  const start = sinceOf(upTo.slice(0, 1)); // what shipped before the first version, by title alone
  const told = new Set(versions.flatMap(namedIn));
  const before = start ? changelogData(projectDir, null).added.filter((e) => dayOf(e.at) < start && !told.has(e.feature)).map((e) => mdPlainText(e.title)) : [];
  const html = reportHtml({ v, last, all, lastReported, before, demo, lang });
  return withRoadmapLock(projectDir, () => {
    if (!isGeneratedOrAbsent(report)) return { ...res, ok: false, skipped: true, stage: "ready", error: M.err.notGenerated(rel(report)) };
    if (readContained(projectDir, notes) !== v.text) return { ...res, ok: false, stage: "ready", error: R.changed(rel(notes)) };
    const day = today();
    if (!v.reported) writeFileAtomic(notes, stampReported(v.text, day, 1 + Math.max(0, ...versions.map((x) => x.report || 0))));
    writeIfAbsent(path.join(releasesRoot(projectDir), ".gitignore"), `*/${REPORT}\n*/demo*\n`);
    writeFileAtomic(report, html);
    return { ...res, stage: "written", wrote: true, reported: v.reported || day, bytes: Buffer.byteLength(html, "utf8") };
  });
}
// The folder a demo of `version` is recorded into → { ok, dir } | { ok: false, error }.
function releaseFolder(projectDir, version) {
  const M = i18n.msg(projectLang(projectDir));
  const v = versionName(version);
  if (!v) return { ok: false, error: M.releaseReport.badVersion(String(version)) };
  const dir = path.join(releasesRoot(projectDir), v);
  if (!existsRaw(path.join(dir, NOTES))) return { ok: false, error: M.releaseReport.noNotes(v) };
  return specsWriteContained(projectDir, path.join(dir, "demo.json")) ? { ok: true, dir } : { ok: false, error: M.stakeholderExport.exportsLinked(path.relative(path.resolve(projectDir), dir).split(path.sep).join("/")) };
}

module.exports = { releaseReport, releaseFolder, demoHtml, __link };
