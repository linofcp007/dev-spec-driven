"use strict";

// The test review's words: the report (Markdown, the user's language) and what the command prints. T: i18n testReview.

const MARK = "<!-- dev-spec test-review -->"; // a report of this command may be written over, no other file
const SHOWN = 8; // of each list, on the command line
const code = (s) => "`" + String(s).replace(/`/g, "'") + "`";
const inline = (s) => String(s).replace(/[\\`*_[\]<>|]/g, "\\$&");
const nameOf = (e) => (e.name || "—").replace(/^(?:\w+\\)+\w+::/, ""); // PHP: the class is its file's
const placeOf = (e) => e.file + (e.line ? ":" + e.line : "");
const LISTS = ["remove", "merge", "strengthen", "functions", "look"];

// Entries → the files they are in, the fullest first, and how many each.
function filesOf(l) {
  const n = new Map();
  for (const e of l) n.set(e.file, (n.get(e.file) || 0) + 1);
  const all = [...n].sort((a, b) => b[1] - a[1]);
  return all.slice(0, SHOWN).map(([f, k]) => `${code(f)} (${k})`).join(", ") + (all.length > SHOWN ? ", …" : "");
}

// One entry → what it says after its name: the reason, what it repeats or leaves alone, what it protects.
function saysOf(e, list, T) {
  const names = (l) => [...new Set(l.map((p) => p.name || p.file))].slice(0, 3);
  return [
    list === "functions" ? T.ranBy(e.tests) : list === "merge" ? T.sameAs(nameOf(e.by), e.by.file === e.file ? "" : e.by.file) : T.why[e.why],
    e.missed ? T.onlyOne(names(e.missed)) : "",
    e.protects ? T.protectsLine(e.protects.map((p) => T.protects[p])) : "",
  ].filter(Boolean).join("; ");
}

function reportMd(r, T, project) {
  const out = [MARK, `# ${T.title(project, suiteName(r.suite))}`, "", T.counted(r.tests) + ".", "", `**${T.nothing}** ${T.how}`, ""];
  if (!r.done) out.push(T.partial(r.probes), "");
  if (r.unread.length) out.push(unread(r, T), "");
  for (const list of LISTS) {
    out.push(`## ${T.lists[list]} (${r[list].length})`, "", r[list].length ? T.about[list] : T.none, "");
    let file = "";
    for (const e of [...r[list]].sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : (a.line || 0) - (b.line || 0)))) {
      if (e.file !== file) { file = e.file; out.push(`### ${code(file)}`, ""); }
      out.push(`- ${e.line ? e.line + " · " : ""}${inline(nameOf(e))} — ${inline(saysOf(e, list, T))}`);
    }
    if (r[list].length) out.push("");
    if (list === "merge" && r.near.length) out.push(T.near(r.near.length), "");
  }
  const u = Object.keys(r.unknown), all = u.reduce((n, k) => n + r.unknown[k].length, 0);
  out.push(`## ${T.lists.unknown} (${all})`, "", all ? T.about.unknown : T.none, "");
  for (const k of u) out.push(`- ${r.unknown[k].length} · ${T.unknown[k]}: ${filesOf(r.unknown[k])}`);
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd() + "\n";
}

const unread = (r, T) => T.unread(r.unread.length, [...r.unread.slice(0, SHOWN), ...(r.unread.length > SHOWN ? ["…"] : [])]);
const suiteName = (s) => (s.folder === "." ? s.runner : s.folder + ":" + s.runner);

function printed(r, T, project) {
  const out = [T.title(project, suiteName(r.suite)), T.counted(r.tests)];
  if (!r.done) out.push(T.partial(r.probes));
  if (r.unread.length) out.push(unread(r, T));
  for (const list of LISTS) {
    if (!r[list].length) continue;
    out.push("", `${T.lists[list]} (${r[list].length}) — ${T.about[list]}`);
    for (const e of r[list].slice(0, SHOWN)) out.push(`  ${placeOf(e)}\n    ${nameOf(e)} — ${saysOf(e, list, T)}`);
    if (r[list].length > SHOWN) out.push("  " + T.more(r[list].length - SHOWN));
  }
  if (LISTS.every((l) => !r[l].length)) out.push("", T.clean);
  const u = Object.keys(r.unknown);
  if (u.length) out.push("", `${T.lists.unknown} — ${T.about.unknown}`, ...u.map((k) => `  ${r.unknown[k].length} · ${T.unknown[k]}`));
  return [...out, "", T.nothing].join("\n");
}

module.exports = { MARK, reportMd, printed, suiteName, LISTS };
