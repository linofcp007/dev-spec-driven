"use strict";

/**
 * dev-spec-driven engine — the comment page (1.64): one artifact of a feature (or any markdown file) as a page whose every paragraph,
 * list item and table can be commented on. `dev-spec comment <feature> [phase]` serves it on this machine (cli/comment.js) and prints
 * what the reader wrote; nothing here approves anything: spec_approve still asks the user.
 *
 *   commentDoc(projectDir, o)    → { ok, title, file, lang, blocks: [{ id, line, section, hash, text, html, changed }], memo }
 *   commentHtml(doc, o)          → the page (o.nonce — its only style and script; o.path — where it posts)
 *   commentMemo(doc, port, token) keeps the page's address and what the reader last saw, in the feature's git-ignored .execution/
 *   commentResult(doc, body)     → { decision, comments: [{ line, section, quote, text }] } — read by block id: a line, a section or a
 *                                  file the page sends is never believed
 *
 * Part of the engine behind mcp/lib/spec.js (the facade) — the lazy tier (engine/index.js LAZY).
 * docs/maintainers/templates-imports-exports.md → The comment page.
 */
const fs = require("fs");
const path = require("path");
const i18n = require("../i18n.js");
// Owned by other engine modules — used at call time only; engine/index.js links them once every module has loaded.
let existingFeature, featureLang, projectLang, normalizeLang, stateFromFile, statePath, phaseFile, existsRaw, readContained, readIfExists, writeFileAtomic, writeIfAbsent,
  specsWriteContained, commentLines, fenceStep, atxHeading, indentOf, sha1Hex, cutText, htmlEsc, markdownToHtml, mdPlainText, expList, expFence, expItem, EXPORT_CSS, isRecord, isObj;
function __link(E) { ({ existingFeature, featureLang, projectLang, normalizeLang, stateFromFile, statePath, phaseFile, existsRaw, readContained, readIfExists, writeFileAtomic, writeIfAbsent,
  specsWriteContained, commentLines, fenceStep, atxHeading, indentOf, sha1Hex, cutText, htmlEsc, markdownToHtml, mdPlainText, expList, expFence, expItem, EXPORT_CSS, isRecord, isObj } = E); }

const FILE_MAX = 1024 * 1024;
const COMMENTS_MAX = 200, TEXT_MAX = 4000, QUOTE_MAX = 300;
const PHASES = ["requirements", "design", "test-plan", "eval-plan", "tasks"];

// The markdown as the blocks a reader points at, each with the line it starts on: a heading, a paragraph, a list item (its nested
// ones with it), a table, a quote, a fenced block. HTML comments (template guidance) are left out, the lines keep their numbers.
function markdownBlocks(md) {
  const lines = commentLines(String(md).replace(/\r\n?/g, "\n").split("\n")).map((c) => (c.hidden ? "" : c.vis));
  const out = [];
  let section = "", listEnd = 0; // a list's end is found once, at its first item (each item asking again was quadratic)
  const put = (from, to) => {
    const text = lines.slice(from, to).join("\n");
    if (text.trim()) out.push({ id: out.length, line: from + 1, section, hash: sha1Hex(text.trim()).slice(0, 12), text, html: markdownToHtml(text) });
  };
  for (let i = 0; i < lines.length;) {
    if (!lines[i].trim()) { i++; continue; }
    let j = i + 1;
    if (fenceStep({ fence: null }, lines[i])) j = expFence(lines, i).next;
    else {
      const h = atxHeading(lines[i], 1, 6, "closing");
      const run = /^\s*\|/.test(lines[i]) ? /^\s*\|/ : /^\s{0,3}>/.test(lines[i]) ? /^\s{0,3}>/ : null;
      if (h) section = mdPlainText(h.text);
      else if (run) while (j < lines.length && run.test(lines[j])) j++;
      else if (expItem(lines[i])) {
        if (i >= listEnd) listEnd = expList(lines, i).next;
        const end = listEnd, base = indentOf(lines[i]);
        const st = { fence: null };
        fenceStep(st, lines[i]);
        while (j < end && (fenceStep(st, lines[j]) || !expItem(lines[j]) || indentOf(lines[j]) > base)) j++;
      } else while (j < lines.length && lines[j].trim() && !fenceStep({ fence: null }, lines[j]) && !atxHeading(lines[j], 1, 6, "closing") && !/^\s{0,3}(?:\||>)/.test(lines[j]) && !expItem(lines[j])) j++;
    }
    put(i, j);
    i = j;
  }
  return out;
}

// o: { name, phase? } — a feature's artifact (no phase: the first one written and not approved yet, else requirements) | { file }.
function commentDoc(projectDir, o) {
  const pl = projectLang(projectDir);
  let lang = pl, file, title, text, feature = null, phase = null, memoFile = null, memo = null;
  if (o.file) {
    const C = i18n.msg(pl).commentPage;
    file = path.resolve(o.file);
    let st = null;
    try { st = fs.lstatSync(file); } catch { /* said below */ }
    if (!st || !st.isFile() || !/\.(?:md|markdown|txt)$/i.test(file)) return { ok: false, code: "bad-file", error: C.badFile(o.file) };
    if (st.size > FILE_MAX) return { ok: false, code: "too-big", error: C.tooBig(o.file) };
    title = path.basename(file);
    text = readIfExists(file);
  } else {
    const f = existingFeature(projectDir, o.name);
    if (!f.ok) return { ok: false, code: f.code, error: f.error };
    lang = featureLang(projectDir, f.slug);
    const C = i18n.msg(lang).commentPage;
    const state = stateFromFile(projectDir, statePath(f.dir));
    const at = (p) => path.join(f.dir, phaseFile(p, state.kind));
    if (o.phase != null && !PHASES.includes(o.phase)) return { ok: false, code: "bad-phase", error: C.badPhase(String(o.phase), PHASES.join(", ")) };
    const approved = (p) => isRecord(state.approvals) && isRecord(state.approvals[p]);
    phase = o.phase || PHASES.find((p) => existsRaw(at(p)) && !approved(p)) || "requirements";
    feature = f.slug;
    file = at(phase);
    text = readContained(projectDir, file);
    if (text != null && text.length > FILE_MAX) return { ok: false, code: "too-big", error: C.tooBig(path.basename(file)) };
    title = `${f.slug} — ${(i18n.msg(lang).stakeholderExport.phases || {})[phase] || phase}`;
    memoFile = path.join(f.dir, ".execution", `comment-${phase}.json`);
    try { memo = JSON.parse(readContained(projectDir, memoFile) || "null"); } catch { memo = null; }
    if (!isObj(memo) || !Number.isInteger(memo.port) || memo.port < 1024 || memo.port > 65535 || !/^[0-9a-f]{32}$/.test(String(memo.token)) || !Array.isArray(memo.seen)) memo = null;
  }
  const C = i18n.msg(lang).commentPage;
  const blocks = text == null ? [] : markdownBlocks(text);
  if (!blocks.length) return { ok: false, code: "empty", error: C.empty(path.basename(file)) };
  const seen = memo ? new Set(memo.seen) : null;
  for (const b of blocks) b.changed = !!seen && !seen.has(b.hash);
  return { ok: true, title, lang, feature, phase, file, blocks, memo, memoFile, version: sha1Hex(blocks.map((b) => b.hash).join(" ")).slice(0, 12) };
}

// Best effort: without it the next round only opens at another address, with nothing marked as changed.
function commentMemo(projectDir, doc, port, token) {
  if (!doc.memoFile || !specsWriteContained(projectDir, doc.memoFile)) return false;
  try {
    writeIfAbsent(path.join(path.dirname(doc.memoFile), ".gitignore"), "*\n");
    writeFileAtomic(doc.memoFile, JSON.stringify({ port, token, seen: doc.blocks.map((b) => b.hash) }) + "\n");
    return true;
  } catch { return false; }
}

// Text a person typed, for a terminal and a model: no control character but a line break and a tab, nothing that is there and not seen
// (zero-width, direction marks, tags) but the joiner and the variation mark emoji are made with, a bounded length.
const typed = (s, max) => cutText(String(s).replace(/\r\n?/g, "\n").replace(/(?![\n\t\u200d\ufe0f])[\p{Cc}\p{Cf}\p{Default_Ignorable_Code_Point}\u2028\u2029]/gu, "").trim(), max);
// What the reader marked, kept only when that block says it: a quote is never the page's word for it.
const letters = (s) => String(s).normalize("NFKC").replace(/[^\p{L}\p{N}]+/gu, "");
function quoted(q, b) {
  const s = typeof q === "string" ? typed(q, QUOTE_MAX).replace(/\s+/g, " ") : "";
  const seen = b.html.replace(/<[^>]*>/g, "").replace(/&(?:#39|#x27|apos|quot|lt|gt|amp|nbsp);/g, "");
  return s && letters(s) && letters(seen).includes(letters(s)) ? s : null;
}
function commentResult(doc, body) {
  if (!isObj(body) || !["comments", "fine"].includes(body.decision) || !Array.isArray(body.comments) || body.comments.length > COMMENTS_MAX) return null;
  const comments = [];
  for (const c of body.comments) {
    if (!isObj(c) || typeof c.text !== "string") return null;
    const text = typed(c.text, TEXT_MAX);
    if (!text) continue;
    if (c.block === null) { comments.push({ line: null, section: null, quote: null, text }); continue; }
    const b = Number.isInteger(c.block) ? doc.blocks[c.block] : null;
    if (!b) return null;
    const plain = mdPlainText(b.text.replace(/^(\s*#.*?)\s+#+\s*$/, "$1").replace(/^\s*(?:#{1,6}\s+|>\s?|[-*+]\s+(?:\[[ xX]\]\s+)?)/, "")).replace(/\s+/g, " ").trim();
    comments.push({ line: b.line, section: b.section || null, quote: quoted(c.quote, b) || cutText(plain, QUOTE_MAX), text });
  }
  if (body.decision === "comments" && !comments.length) return null;
  return { decision: comments.length ? "comments" : "fine", comments: comments.sort((a, b) => (a.line === null ? Infinity : a.line) - (b.line === null ? Infinity : b.line) || 0) };
}

const PAGE_CSS = `
h2{color:var(--text)} .kicker{color:var(--muted)} body{padding-bottom:96px} .b{position:relative;border-radius:10px;padding:1px 12px;margin:0 -12px;border-left:3px solid transparent}
.b:hover,.b:focus-within{background:var(--bg3)} .b.has{border-left-color:var(--accent)} .b.new{border-left-color:#E0A100}
.b.new::before{content:attr(data-new);position:absolute;right:12px;bottom:4px;font-size:.7rem;color:#E0A100}
.b h1{font-size:1.35rem} .add{position:absolute;right:8px;top:4px;opacity:0;font-size:.78rem;padding:4px 10px} .b:hover .add,.add:focus{opacity:1}
@media (hover:none){ .add{opacity:.75} }
.note{margin:8px 0 10px;background:var(--bg2);border:1px solid var(--accent2);border-radius:10px;padding:10px 12px} .note q{display:block;color:var(--muted);font-size:.8rem;margin-bottom:6px}
textarea{width:100%;min-height:64px;background:var(--bg);color:var(--text);border:1px solid var(--border);border-radius:8px;padding:8px;font:inherit;font-size:.92rem;resize:vertical}
.row{display:flex;gap:8px;justify-content:flex-end;margin-top:6px;align-items:center;flex-wrap:wrap}
.bar{position:fixed;left:0;right:0;bottom:0;background:var(--bg2);border-top:1px solid var(--border);padding:12px 20px} .bar .row{max-width:980px;margin:0 auto}
.btn.main{background:var(--brand);border-color:var(--brand);color:#fff} .btn:disabled{opacity:.45;cursor:default} #msg{flex:1;min-width:200px;color:var(--muted);font-size:.86rem}
:focus-visible{outline:2px solid var(--accent);outline-offset:2px}`;
/* c8 ignore start — runs in the browser */
function pageScript() {
  const cfg = JSON.parse(document.getElementById("cfg").textContent), T = cfg.text, KEY = "dev-spec-comments:" + cfg.path;
  const $ = (id) => document.getElementById(id);
  let notes = [], sent = false;
  try { notes = JSON.parse(localStorage.getItem(KEY + cfg.version) || "[]"); } catch { notes = []; }
  const save = () => { try { localStorage.setItem(KEY + cfg.version, JSON.stringify(notes)); } catch { /* private window: they live in the page alone */ } paint(); };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  function paint() {
    const n = notes.filter((x) => x.text.trim()).length;
    $("send").disabled = sent || !n; $("fine").disabled = sent || n > 0;
    $("send").textContent = T.send + (n ? " (" + n + ")" : "");
    document.querySelectorAll(".b").forEach((b) => b.classList.toggle("has", notes.some((x) => String(x.block) === b.dataset.id)));
  }
  function draw(x, focus) {
    const box = el("div", "note"), area = el("textarea"), row = el("div", "row"), del = el("button", "btn", T.remove);
    if (x.quote) box.append(el("q", "", x.quote));
    area.value = x.text; area.placeholder = T.placeholder; area.setAttribute("aria-label", T.placeholder); area.maxLength = cfg.max;
    area.addEventListener("input", () => { x.text = area.value; save(); });
    del.type = "button"; del.addEventListener("click", () => { notes.splice(notes.indexOf(x), 1); box.remove(); save(); });
    row.append(del); box.append(area, row);
    (x.block === null ? $("general") : document.querySelector('.b[data-id="' + x.block + '"]')).append(box);
    if (focus) area.focus();
  }
  notes = notes.filter((x) => x && typeof x.text === "string" && (x.block === null || document.querySelector('.b[data-id="' + Number(x.block) + '"]')));
  notes.forEach((x) => draw(x, false));
  const add = (block, quote) => { if (sent || notes.length >= cfg.most) return; const x = { block, quote, text: "" }; notes.push(x); draw(x, true); save(); };
  let picked = "";
  const pick = () => { const s = getSelection(); picked = s && !s.isCollapsed ? s.toString().replace(/\s+/g, " ").trim().slice(0, 300) : ""; };
  document.querySelectorAll(".b").forEach((b) => {
    const btn = b.querySelector(".add");
    btn.addEventListener("mousedown", pick); // the click itself would clear the selection
    btn.addEventListener("click", () => { const q = b.textContent.replace(/\s+/g, " ").includes(picked) ? picked : ""; picked = ""; add(Number(b.dataset.id), q); });
  });
  $("whole").addEventListener("click", () => add(null, ""));
  const say = (t) => { $("msg").textContent = t; };
  async function send(decision) {
    if (sent) return;
    sent = true; paint(); say("…");
    try {
      const r = await fetch(cfg.path + "send", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ decision, comments: notes.filter((x) => x.text.trim()) }) });
      if (!r.ok) throw new Error(String(r.status));
      try { localStorage.removeItem(KEY + cfg.version); } catch { /* private window */ }
      document.querySelectorAll("textarea,.note button,.add,#whole").forEach((x) => { x.disabled = true; });
      say(decision === "fine" ? T.sentFine : T.sent);
      const until = Date.now() + 2 * 3600e3;
      const wait = async () => { // the next version is served at the same address
        try { const s = await fetch(cfg.path + "state", { cache: "no-store" }); if (s.ok) return location.reload(); } catch { /* not back yet */ }
        if (Date.now() < until) setTimeout(wait, 2000);
      };
      setTimeout(wait, 2500);
    } catch { sent = false; paint(); say(T.lost); }
  }
  $("send").addEventListener("click", () => send("comments"));
  $("fine").addEventListener("click", () => send("fine"));
  paint();
}
/* c8 ignore stop */

function commentHtml(doc, o) {
  const C = i18n.msg(doc.lang).commentPage;
  const cfg = JSON.stringify({ path: o.path, version: doc.version, max: TEXT_MAX, most: COMMENTS_MAX, text: C.page }).replace(/</g, "\\u003c");
  const n = doc.blocks.filter((b) => b.changed).length;
  return `<!doctype html>
<html lang="${normalizeLang(doc.lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${htmlEsc(doc.title)}</title>
<style nonce="${o.nonce}">
${EXPORT_CSS}${PAGE_CSS}
</style>
</head>
<body><div class="wrap">
<header><div class="kicker">${htmlEsc(C.kicker)}</div><h1>${htmlEsc(doc.title)}</h1><div class="lead">${htmlEsc(C.how)}${n ? " " + htmlEsc(C.changed(n)) : ""}</div></header>
<main>
${doc.blocks.map((b) => `<div class="b${b.changed ? " new" : ""}" data-id="${b.id}"${b.changed ? ` data-new="${htmlEsc(C.changedTag)}"` : ""}>${b.html}<button type="button" class="btn add">${htmlEsc(C.comment)}</button></div>`).join("\n")}
</main>
<div id="general"></div>
</div>
<div class="bar"><div class="row"><span id="msg" role="status">${htmlEsc(C.notApproval)}</span>
<button type="button" class="btn" id="whole">${htmlEsc(C.whole)}</button><button type="button" class="btn" id="fine">${htmlEsc(C.fine)}</button><button type="button" class="btn main" id="send">${htmlEsc(C.page.send)}</button></div></div>
<script type="application/json" id="cfg" nonce="${o.nonce}">${cfg}</script>
<script nonce="${o.nonce}">(${pageScript.toString()})();</script>
</body>
</html>
`;
}

module.exports = { commentDoc, commentHtml, commentMemo, commentResult, __link };
