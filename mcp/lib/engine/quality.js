"use strict";

/**
 * dev-spec-driven engine — spec quality: cross-feature criteria, glossary, design weigh, clarify.
 * Cross-feature acceptance criteria, the glossary, the design's trade-offs and risks, the constraint nudge, and
 * spec_clarify.
 *
 * Part of the engine behind mcp/lib/spec.js (the facade); the module rule is in engine/index.js.
 */
const fs = require("fs");
const path = require("path");
const i18n = require("../i18n.js");
const { CTX } = require("./ctx.js"); // the shared per-call state (mutated in place)
// Owned by other engine modules — used at call time only; engine/index.js links them once every module has loaded.
let acIndex, acOneLine, activeDesign, artifactReport, bracketPlaceholders, clarificationMarkers,
  criterionBlocks, detectTracks, dirKey, earsValidate, errs, existingFeature, featureDirs, featureLang, ghostMarkers,
  headingEntries, headingLeadRe, inactiveMarkerLines, isGenericSlot, genericAnswer, isObj, isRecord, markerTracks, normalizeLang,
  OPTIONAL_TRACKS, packDesignBlock, packOf, packRegistry, packRequirementsBlock, packTracks, placeholderReport,
  projectLang, RE_EDGE_CASES, RE_INDEPENDENT_TEST, RE_LIST_ITEM, RE_NFR, RE_OUT_OF_SCOPE, RE_SUCCESS_CRITERIA,
  RE_TODO_SENTINEL, readCacheKey, readContained, readIfExists, readTemplateFile, blankHtmlComments,
  savedTracks, scanTaskLines, specsRoot, stateFromFile, statePath, steeringFrontMatter, stripEnds,
  stripFencedCode, stripHtmlComments, stripStart, stripSupersedes, supersededByIndex, templateFileList,
  templateOverride, trackLabel, trackMarker, unitIn,
  FOLD_CASE, GUARD_CODE_EXT, implementsKey, implementsPath, implementsRel, isImplementsGlob, isInsideDir, isNetworkPath, isTestCodePath, SCAN_IGNORE, toPosix, changeViews,
  featureSize, CHANGE_FILE, isChangeDir, extractSection, changeScope, builtinTemplateReqs, cueRules, SIGNALS, trackSectionTable, packFragment, packTitle, slugify, dayOf,
  closestName, sectionState, tableCells, projectFileInside, readFileHead, realRootOf,
  naAnswer, uiStateNames; // markdown.js — 1.38 doctor's ui-states (an n/a cell; the state labels of every language, from the corpus)
let builtinGlossLines, glossVisibleLines; // markdown.js — 1.42 the glossary check's template lines (the corpus), the one visible-lines rule
let stripEnd, steeringGlobMatch; // core.js — 1.41 the Reference Examples table (a header cell's colon; an Applies-to glob)
let RE_IMPL_ANNOTATED; // core.js — 1.41.0 review 2: a Copy cell in implementsPath's annotated single-path form is no list
let stateData; // state.js — 1.46 THE read of a .state.json (the revocations the repository's record keeps)
let exposedState, exposedNudge; // exposed.js — 1.62 what the feature opens to whoever reaches the server
function __link(E) { ({ stateData, acIndex, acOneLine, activeDesign, artifactReport, bracketPlaceholders,
  clarificationMarkers, criterionBlocks, detectTracks, dirKey, earsValidate, errs, existingFeature, featureDirs,
  featureLang, ghostMarkers, headingEntries, headingLeadRe, inactiveMarkerLines, isGenericSlot, genericAnswer, isObj, isRecord,
  markerTracks, normalizeLang, OPTIONAL_TRACKS, packDesignBlock, packOf, packRegistry, packRequirementsBlock,
  packTracks, placeholderReport, projectLang, RE_EDGE_CASES, RE_INDEPENDENT_TEST, RE_LIST_ITEM, RE_NFR, RE_OUT_OF_SCOPE,
  RE_SUCCESS_CRITERIA, RE_TODO_SENTINEL, readCacheKey, readContained, readIfExists, readTemplateFile,
  blankHtmlComments, savedTracks, scanTaskLines, specsRoot, stateFromFile, statePath, steeringFrontMatter,
  stripEnds, stripFencedCode, stripHtmlComments, stripStart, stripSupersedes, supersededByIndex,
  templateFileList, templateOverride, trackLabel, trackMarker, unitIn,
  FOLD_CASE, GUARD_CODE_EXT, implementsKey, implementsPath, implementsRel, isImplementsGlob, isInsideDir, isNetworkPath, isTestCodePath, SCAN_IGNORE, toPosix, changeViews,
  featureSize, CHANGE_FILE, isChangeDir, extractSection, changeScope, builtinTemplateReqs, cueRules, SIGNALS, trackSectionTable, packFragment, packTitle, slugify, dayOf,
  closestName, sectionState, tableCells, projectFileInside, readFileHead, realRootOf, naAnswer, uiStateNames, builtinGlossLines, glossVisibleLines,
  stripEnd, steeringGlobMatch, RE_IMPL_ANNOTATED, exposedState, exposedNudge } = E); }

// ---------------------------------------------------------------------------
// spec quality: steering amendments · cross-feature acceptance criteria · the glossary
// ---------------------------------------------------------------------------

// --- Q2: cross-feature acceptance criteria — near-duplicates and likely conflicts ---
// A deterministic heuristic over the ACTIVE plain features' criteria (bugfixes restate the behaviour they restore; spikes have
// none; archived features are out). Each criterion is normalized (acShape): _Supersedes:_ markers and IDs dropped, accents
// folded, lower-cased, EN/PT/ES stop words and EARS keywords out, a light plural fold → its content words, split at the modal
// into the TRIGGER (the words before "THE SYSTEM SHALL" / "O SISTEMA DEVE" / "EL SISTEMA DEBE", else before the first modal)
// and the RESPONSE (the modal on — a NÃO / NO / NUNCA right before it included); each clause keeps its words in document order.
// The polarity is the RESPONSE's (SHALL NOT / NÃO DEVE / NO DEBE / never / cannot …, RE_XAC_NEG on the response only): a
// negative in the trigger ("IF the service cannot be reached", "can't log in", "no puede ser contactado") never flips it. A
// negative in the trigger (not / no — EN / ES — / never / cannot / n't / non- / without, não / nunca / jamais / sem / nenhum,
// nunca / jamás / sin / ningún) marks the next content word ("!verified"): a word negated in one trigger only makes the two
// conditions complementary ("is not verified" / "is verified", "non-admin" / "admin") — such a pair is never reported. The
// numbers apart, each with the word after it (1,000 = 1000; 0,5 = 0.5; "5 attempts" ≠ "5 minutes"; "10%" ≠ "10 EUR").
// A clause's similarity is ORDER-aware: the shared words that keep their relative order (the longest common subsequence) over
// the union — equal to Jaccard when nothing moved, lower when roles or directions swap ("buyer rates seller" / "seller rates
// buyer", "savings to checking" / "checking to savings"). A pair of criteria of two different features (candidates: the whole
// words ≥ XAC_CONFLICT alike, Jaccard) is
//   duplicate (near-duplicate)       — the triggers AND the responses each MORE than XAC_DUPLICATE alike (or both without a
//                                      trigger), same polarity, the same numbers with the same units;
//   conflict  (opposite-modal)       — the triggers ≥ XAC_TRIGGER alike (or both without one), the responses ≥ XAC_RESPONSE,
//                                      one SHALL, the other SHALL NOT;
//   conflict  (different-numbers)    — the same, same polarity, both with numbers and not the same ones.
// Left out: template criteria (a slot left, or the words of a built-in / track-pack / project template criterion whatever its
// numbers — two +sec features share their scaffolded [SEC] criteria, two +ai ones their "at least N% of the golden set"), a pair
// of light edits of the SAME template criterion (both ≥ XAC_DUPLICATE alike to it), criteria with fewer than XAC_MIN_WORDS
// words, criteria retired by a shipped feature's _Supersedes:_, and a pair where one declares _Supersedes:_ of the other
// (shipped or pending). Bounded: candidates
// come from an inverted index over each criterion's rarest words (the all-pairs prefix filter — exact for the similarity
// threshold, never O(n²) over a big catalog), capped at XAC_MAX_CRITERIA criteria, XAC_MAX_COMPARISONS comparisons and
// XAC_MAX_PAIRS pairs (`truncated`). Surfaces: doctor warn cross-feature-acs, spec_export {format: "catalog"} `crossAcs` + a SPECS.md section.
const XAC_DUPLICATE = 0.8; // strictly more, per clause: one word of five differing (4/5 = 0.8) is no duplicate
const XAC_CONFLICT = 0.7;
const XAC_TRIGGER = 0.5;
const XAC_RESPONSE = 0.5; // a conflict's responses: the same action, the polarity or the numbers opposed
const XAC_MIN_WORDS = 3;
const XAC_MAX_CRITERIA = 4000;
const XAC_MAX_COMPARISONS = 200000;
const XAC_MAX_PAIRS = 200;
const XAC_STOP = new Set((
  // EN
  "a an the and or nor of to in on at for from by with as is are was were be been being it its this that these those which who whom whose " +
  "when while if then where whenever shall must should will would may might can could not never no any all each every some such than into onto " +
  "over under within without between after before during per via about up down out system systems also only both either neither so do does " +
  "has have had there their them they " +
  // PT (accents folded)
  "o os um uma uns umas de do da dos das em na nos nas num numa por para com sem e ou que se entao quando enquanto onde sistema deve devera " +
  "devem deverao nao nunca ao aos pelo pela pelos pelas seu sua seus suas este esta estes estas esse essa esses essas isso isto qualquer cada " +
  "todo toda todos todas caso sempre ja pode podera puder possa ser sao foi " +
  // ES (accents folded)
  "el la los las un unos unas del al con sin y si entonces cuando mientras donde debe debera deben deberan su sus estos ese esos eso esto " +
  "cualquier lo le les sea es son fue siempre ya puede podra pueda"
).split(/\s+/).filter(Boolean));
const XAC_MODALS = "shall|must|deve|devera|devem|deverao|debe|debera|deben|deberan";
// The response's start: "the system shall" / "o sistema (não) deve" / "el sistema (no) debe" (group 1 = the negator + modal),
// else the first modal with the negator right before it.
const RE_XAC_SYS_MODAL = new RegExp("(?<![\\p{L}\\p{N}])(?:system|sistema)\\s+((?:(?:nao|no|nunca|jamais|jamas)\\s+)?(?:" + XAC_MODALS + ")(?![\\p{L}\\p{N}]))", "u");
const RE_XAC_MODAL = new RegExp("(?<![\\p{L}\\p{N}])(?:(?:nao|no|nunca|jamais|jamas)\\s+)?(?:" + XAC_MODALS + ")(?![\\p{L}\\p{N}])", "u");
// A trigger's negators (accents folded): the next content word is read negated. "no" only in EN / ES (PT "no" is em + o).
const XAC_TRIGGER_NEG = new Set("not never nor without nao nunca jamais jamas sem nenhum nenhuma sin ningun ninguna ninguno".split(" "));
// "can't" / "doesn't" / "isn't", "cannot", "non-admin" → " not " (trigger only: the response's own polarity reads them raw).
const RE_XAC_NT = /(?<![\p{L}\p{N}])(?:can|won|don|doesn|didn|isn|aren|wasn|weren|hasn|haven|hadn|couldn|shouldn|wouldn|mustn|shan|needn|mightn|ain)['’]t(?![\p{L}\p{N}])/gu;
const RE_XAC_CANNOT = /(?<![\p{L}\p{N}])(?:cannot|non-(?=\p{L}))/gu;
const RE_XAC_NEG = new RegExp([
  "(?:shall|must|should|will|may|can)\\s+(?:not|never)",
  "(?:shan't|mustn't|won't|cannot|can't)",
  "(?:nao|nunca|jamais)\\s+(?:deve|devera|devem|deverao|pode|podera)",
  "(?:deve|devera|devem|deverao|debe|debera|deben|deberan)\\s+(?:nunca|jamais|jamas)",
  "(?:no|nunca|jamas)\\s+(?:debe|debera|deben|deberan|puede|podra)",
].map((s) => "(?<![\\p{L}\\p{N}])" + s + "(?![\\p{L}\\p{N}])").join("|"), "u");
const RE_XAC_IDS = /(?<![A-Za-z0-9])(?:US-\d+\.AC-\d+|SC-\d+|EC-\d+|NFR-\d+|FR-\d+|T-\d+)(?!\d)/g;
// "1,000" / "1.000" (thousands) → 1000; "0,5" → 0.5; "15" → 15.
function xacNumber(s) {
  const parts = s.split(/[.,]/);
  if (parts.length > 1 && parts.slice(1).every((p) => p.length === 3)) return String(Number(parts.join("")));
  if (parts.length === 1) return String(Number(s));
  return String(Number(parts.slice(0, -1).join("") + "." + parts[parts.length - 1]));
}
// A light plural fold: EN drops a final "s" (not "ss" / "us" / "is"); PT / ES also "-es" after r, l, n, z, d ("valores" →
// "valor", "notificaciones" → "notificacion").
function xacStem(w, base) {
  if (w.length <= 3) return w;
  if (base !== "en" && w.length > 5 && /[rlnzd]es$/.test(w)) return w.slice(0, -2);
  return /(?:ss|us|is)$/.test(w) || !w.endsWith("s") ? w : w.slice(0, -1);
}
// A clause's content words in document order, each once (its first occurrence). neg: a trigger — its negators mark the next
// content word ("!verified"); "no" counts only outside Portuguese (em + o).
function xacWords(text, base, neg) {
  const out = [], seen = new Set();
  let pending = false;
  for (const t of text.match(/\p{L}+/gu) || []) {
    if (neg && (XAC_TRIGGER_NEG.has(t) || (t === "no" && base !== "pt"))) { pending = true; continue; }
    if (t.length < 2 || XAC_STOP.has(t)) continue;
    const w = (pending ? "!" : "") + xacStem(t, base);
    pending = false;
    if (!seen.has(w)) { seen.add(w); out.push(w); }
  }
  return out;
}
// The numbers, each with the word right after it ("5 attempt", "15 minute", "10 %"; a stop word is no unit) → [key], in order.
const RE_XAC_NUM = /(\p{N}+(?:[.,]\p{N}+)*)(?:\s*(%|\p{L}+))?/gu;
function xacNumbers(low, base) {
  const out = [];
  for (const m of low.matchAll(RE_XAC_NUM)) {
    const u = m[2] && (m[2] === "%" || (m[2].length > 1 && !XAC_STOP.has(m[2]))) ? (m[2] === "%" ? "%" : xacStem(m[2], base)) : "";
    out.push({ n: xacNumber(m[1]), u });
  }
  return out;
}
// One criterion → { words: Set, list: [sorted words], trig: [words in order], resp: [words in order], trigNeg: bool,
// nums: [numbers in document order], numKey: "n unit|…" (sorted), neg: the response's polarity }.
function acShape(text, lang) {
  const base = i18n.baseLang(normalizeLang(lang));
  const low = stripSupersedes(String(text || "")).replace(RE_XAC_IDS, " ").replace(/\[(?:SaaS|AI|SEC|PRIVACY|DIST|API|UI|OBS|DATA|PORT)\]/g, " ")
    .normalize("NFD").replace(/\p{M}+/gu, "").toLowerCase();
  const sys = low.match(RE_XAC_SYS_MODAL);
  const m = sys ? null : low.match(RE_XAC_MODAL);
  const at = sys ? sys.index + sys[0].length - sys[1].length : m ? m.index : 0;
  const resp = low.slice(at);
  const trig = xacWords(low.slice(0, at).replace(RE_XAC_NT, " not ").replace(RE_XAC_CANNOT, " not "), base, true);
  const respWords = xacWords(resp, base, false);
  const words = new Set([...trig, ...respWords]);
  const nums = xacNumbers(low, base);
  return { words, list: [...words].sort(), trig, resp: respWords, nums: nums.map((x) => x.n),
    numKey: nums.map((x) => x.n + (x.u ? " " + x.u : "")).sort().join("|"), neg: RE_XAC_NEG.test(resp) };
}
// Two clauses' ORDER-aware similarity: the shared words kept in the same relative order (the longest common subsequence — of
// two orderings of one set, the longest increasing run of positions: O(k log k)) over the union. Both empty → 1, one → 0.
function xacClauseSim(a, b) {
  if (!a.length && !b.length) return 1;
  if (!a.length || !b.length) return 0;
  const inB = new Map(b.map((w, i) => [w, i]));
  const tails = [];
  let shared = 0;
  for (const w of a) {
    const x = inB.get(w);
    if (x === undefined) continue;
    shared++;
    let lo = 0, hi = tails.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (tails[mid] < x) lo = mid + 1; else hi = mid; }
    tails[lo] = x;
  }
  return tails.length / (a.length + b.length - shared);
}
// Complementary conditions: a word one trigger negates and the other does not ("!verified" / "verified").
function xacOpposed(a, b) {
  const has = (s, w) => s.includes(w);
  return a.some((w) => (w[0] === "!" ? has(b, w.slice(1)) : has(b, "!" + w)));
}
// A criterion's skeleton: its words and polarity, the numbers aside — a template criterion with its [85] / $[0.03] slots filled
// in ("at least 90% of the golden eval set") is still that template's boilerplate, in every feature that has the track.
const acSkeleton = (s) => s.list.join(" ") + "|" + (s.neg ? 1 : 0);
// A template-criteria table → { skel: Set, shapes: [shape] } (shapes: one per skeleton).
function templateShapeTable(texts) {
  const skel = new Set(), shapes = [];
  for (const [text, l] of texts) {
    for (const e of acIndex(text || "").values()) {
      if (e.text.includes("{{")) continue; // a {{variable}} differs per feature
      const s = acShape(e.text, l);
      const k = acSkeleton(s);
      if (!s.list.length || skel.has(k)) continue;
      skel.add(k);
      shapes.push(s);
    }
  }
  return { skel, shapes };
}
// Every built-in template criterion (EN / PT / pt-BR / ES, every built-in track, the bugfix requirements) — process-wide. 1.24 r6
// the requirement templates come from the corpus (markdown.js builtinTemplateReqs — acIndex reads them here, live) —
// rendering every language's here loaded pt.js, es.js and pt-BR into every English doctor / next_action. Kept while that list is
// the same array (a corpus dropped under a long-lived process hands out a new one).
let XAC_TEMPLATES = null; // { docs, table }
function builtinTemplateAcs() {
  const docs = builtinTemplateReqs();
  if (!XAC_TEMPLATES || XAC_TEMPLATES.docs !== docs) XAC_TEMPLATES = { docs, table: templateShapeTable(docs) };
  return XAC_TEMPLATES.table;
}
// …and the project's own (this call's): its track packs' criteria and its requirements templates (.specs/templates/).
function projectTemplateAcs(projectDir) {
  const texts = [];
  for (const tr of packTracks()) {
    const pack = packOf(tr);
    if (pack) for (const l of i18n.LANGS) { try { texts.push([packRequirementsBlock(pack, l, "", {}), l]); } catch { /* ignore */ } }
  }
  for (const key of ["requirements", "bug-requirements"]) for (const l of i18n.LANGS) {
    try { const o = templateOverride(projectDir, key, l); if (o) texts.push([o.text, l]); } catch { /* ignore */ }
  }
  return templateShapeTable(texts);
}
const jaccard = (a, b) => {
  if (!a.size && !b.size) return 1;
  let n = 0;
  for (const w of a) if (b.has(w)) n++;
  return n / (a.size + b.size - n);
};
// The criteria crossFeatureAcs compares, with the prefix-filter index over them → { crit, index, truncated }. Built once per
// engine call (the read-cache scope: doctor runs once per feature in spec_upgrade — rebuilding it every time cost seconds on
// 50 features); any engine write in the call drops it (forgetCached / invalidateReadCache). ACROSS calls (every doctor /
// next_action runs it): each feature's kind / language / tracks are cached by its .state.json file signature (lstat: size,
// times, inode) and the project's context (track packs, templates, project language), its compared criteria by its
// requirements.md signature too — XAC_FEATURE_CACHE, the PACK_CACHE pattern, bounded — and the whole table (index included,
// and the pairs computed from it: table.results) is reused while no signature changed and no feature declares _Supersedes:_
// (XAC_TABLE_CACHE). A feature whose tracks are inferred from its files (no saved list, pre-1.13) or that recorded track-pack
// markers (ghost markers are per call) is never cached; the other features' rows and the table are keyed by the call's
// ghost-marker set too. Cached rows were built after readContained's containment check; the
// signature carries the inode.
const XAC_FEATURE_CACHE = new Map(); // readCacheKey(feature dir) → { stateSig, ctx, kind, lang, tracks, reqSig, ghosts, rows, hasSup } | { archived, reqSig, hasSup }
const XAC_FEATURE_CACHE_MAX = 5000;
let XAC_TABLE_CACHE = null; // { key, table }
// A file modified in the last XAC_OPTS.racyMs is "racily clean" (git's rule): a same-size rewrite within the file system's time
// resolution would keep its signature — such a file gets a signature that never matches (recomputed until it settles).
const XAC_OPTS = { racyMs: 2000 }; // the racy window (tests set it — 1.43 B8: a count row keeps the cache cold with Infinity)
let xacRacy = 0;
const xacStatSig = (file) => {
  try {
    const st = fs.lstatSync(file);
    if (Math.abs(Date.now() - st.mtimeMs) < XAC_OPTS.racyMs) return "racy:" + ++xacRacy;
    return [st.isSymbolicLink() ? "l" : st.isFile() ? "f" : "o", st.dev, st.ino, st.size, st.mtimeMs, st.ctimeMs].join(":");
  } catch { return "-"; }
};
// The project context a feature's rows depend on: its valid track packs (their scan signatures) and its template files.
function xacContextSig(projectDir) {
  const reg = packRegistry();
  return reg.packs.map((p) => p.name + "|" + p.token + "|" + (p.sig || "")).join(",") + "\n" +
    templateFileList(projectDir).map((f) => f.rel + "=" + xacStatSig(f.abs)).join(",");
}
// One feature's compared criteria (template criteria, slots, short ones left out) → { rows: [{ id, key, text, shape, near }],
// hasSup }. tmplOf() gives the template criteria (built on first use).
function xacFeatureRows(projectDir, s, state, tracks, tmplOf) {
  const full = readContained(projectDir, path.join(s.dir, "requirements.md"));
  if (!full) return { rows: [], hasSup: false };
  const raw = state.kind === "change" ? changeViews(full).criteria : full; // a change's criteria: change.md without its task blocks
  const lng = typeof state.lang === "string" ? state.lang : projectLang(projectDir);
  const rows = [];
  for (const e of acIndex(activeDesign(raw, tracks)).values()) {
    // a slot left: nothing written to compare (a placeholder is a bracket or the TODO sentinel — none, nothing to look up)
    if ((e.text.includes("[") || e.text.includes("TODO")) && placeholderReport(e.text).length) continue;
    const shape = acShape(e.text, lng);
    if (shape.list.length < XAC_MIN_WORDS) continue;
    const tmpl = tmplOf();
    if (tmpl.skel.has(acSkeleton(shape))) continue; // a template criterion (its number slots filled in or not)
    // The template criteria it is a light edit of: two criteria near the SAME one are that template's boilerplate, not a pair.
    const n = shape.words.size;
    const near = [];
    tmpl.shapes.forEach((t, ti) => {
      if (t.neg === shape.neg && t.words.size >= n * XAC_DUPLICATE && t.words.size * XAC_DUPLICATE <= n && jaccard(t.words, shape.words) >= XAC_DUPLICATE) near.push(ti);
    });
    rows.push({ id: e.id, key: dirKey(s.dir) + "\n" + e.id, raw: e.text, shape, near }); // its one line: only when paired (xacText)
  }
  return { rows, hasSup: /_Supersedes:/i.test(raw) };
}
function xacTable(projectDir) {
  const root = dirKey(specsRoot(projectDir));
  if (CTX.READ_CACHE && CTX.XAC_MEMO && CTX.XAC_MEMO.root === root) return CTX.XAC_MEMO.table;
  let tmpl = null; // the template criteria (built-in + this project's), read on the first criterion
  const tmplOf = () => {
    if (!tmpl) { const b = builtinTemplateAcs(), p = projectTemplateAcs(projectDir); tmpl = { skel: new Set([...b.skel, ...p.skel]), shapes: b.shapes.concat(p.shapes) }; }
    return tmpl;
  };
  const ctx = xacContextSig(projectDir) + "\n" + normalizeLang(projectLang(projectDir));
  const putCache = (ck, e) => { if (XAC_FEATURE_CACHE.size >= XAC_FEATURE_CACHE_MAX) XAC_FEATURE_CACHE.clear(); XAC_FEATURE_CACHE.set(ck, e); };
  // Pass 1: the active plain features — kind, language and tracks from the cache while .state.json is unchanged, else read
  // (detectTracks also notes the ghost markers of missing packs; a feature that recorded packMarkers is never cached).
  const feats = [];
  let anySup = false;
  for (const s of featureDirs(projectDir)) {
    const reqFile = path.join(s.dir, "requirements.md"), ck = readCacheKey(s.dir);
    const reqSig = xacStatSig(reqFile), hit = XAC_FEATURE_CACHE.get(ck);
    if (s.archived) { // an archived feature only matters for its _Supersedes:_ (supersededByIndex)
      let hasSup;
      if (hit && hit.archived && hit.reqSig === reqSig) hasSup = hit.hasSup;
      else {
        const raw = readContained(projectDir, reqFile);
        hasSup = !!raw && /_Supersedes:/i.test(raw);
        putCache(ck, { archived: true, reqSig, hasSup });
      }
      anySup = anySup || hasSup;
      continue;
    }
    const stateSig = xacStatSig(statePath(s.dir));
    if (hit && !hit.archived && hit.stateSig === stateSig && hit.ctx === ctx) {
      if (hit.kind !== "feature") continue;
      feats.push({ s, ck, reqSig, stateSig, hit, lang: hit.lang, tracks: hit.tracks, cacheable: true });
      continue;
    }
    const state = stateFromFile(projectDir, statePath(s.dir));
    const kind = state.kind || "feature";
    const cacheable = !!savedTracks(state) && !(isObj(state.packMarkers) && Object.keys(state.packMarkers).length) && !state.invalid;
    const tracks = kind === "feature" ? detectTracks(s.dir) : null;
    const lang = typeof state.lang === "string" ? state.lang : null;
    if (cacheable) putCache(ck, { stateSig, ctx, kind, lang, tracks, reqSig: null, rows: null, hasSup: false });
    if (kind === "feature") feats.push({ s, ck, reqSig, stateSig, hit: cacheable ? XAC_FEATURE_CACHE.get(ck) : null, lang, tracks, cacheable });
  }
  // The ghost markers of this call (missing packs a feature's packMarkers still name — noted by detectTracks in pass 1, per call):
  // they make a heading inactive in EVERY feature's requirements.md, so a feature's cached rows and the cached table hold only
  // for the same set (a removed feature took the last ghost of a deleted pack with it, and a long-lived
  // process kept the rows computed with its [MARKER] sections dropped — a fresh process reported the conflict).
  const ghosts = ghostMarkers().map(([n, m]) => n + "=" + m).sort().join(",");
  // Pass 2: each feature's rows — from the cache while its requirements.md and the ghost markers are unchanged too.
  const perFeature = feats.map((f) => {
    if (f.hit && f.hit.rows && f.hit.reqSig === f.reqSig && f.hit.ghosts === ghosts) { anySup = anySup || f.hit.hasSup; return { f, rows: f.hit.rows }; }
    const r = xacFeatureRows(projectDir, f.s, { lang: f.lang }, f.tracks, tmplOf);
    if (f.hit) Object.assign(f.hit, { reqSig: f.reqSig, ghosts, rows: r.rows, hasSup: r.hasSup });
    anySup = anySup || r.hasSup;
    return { f, rows: r.rows };
  });
  // The whole table from the last call, while nothing changed (no _Supersedes:_ anywhere — its retirements read other states).
  const tableKey = anySup || feats.some((f) => !f.cacheable) ? null : root + "\n" + ctx + "\nghosts:" + ghosts + "\n" + feats.map((f) => f.ck + "|" + f.reqSig + "|" + f.stateSig).join("\n");
  if (tableKey && XAC_TABLE_CACHE && XAC_TABLE_CACHE.key === tableKey) {
    if (CTX.READ_CACHE) CTX.XAC_MEMO = { root, table: XAC_TABLE_CACHE.table };
    return XAC_TABLE_CACHE.table;
  }
  const sup = anySup ? supersededByIndex(projectDir) : null;
  const crit = [];
  let truncated = false;
  outerFeat: for (const { f, rows } of perFeature) {
    for (const r of rows) {
      if (sup && sup.live.has(r.key)) continue; // retired by a shipped feature: not what the system does today
      if (crit.length >= XAC_MAX_CRITERIA) { truncated = true; break outerFeat; }
      crit.push({ feature: f.s.slug, id: r.id, row: r, shape: r.shape, near: r.near, declared: (sup && sup.get(r.key)) || [] });
    }
  }
  // The prefix filter: words ordered rarest first (document frequency, then the word); a criterion is indexed by its first
  // |w| - ⌈t·|w|⌉ + 1 words — two criteria at least t alike always share one of them (exact, never a missed pair).
  const df = new Map();
  for (const c of crit) for (const w of c.shape.list) df.set(w, (df.get(w) || 0) + 1);
  const rank = (a, b) => df.get(a) - df.get(b) || (a < b ? -1 : a > b ? 1 : 0);
  const index = new Map();
  crit.forEach((c, i) => {
    const toks = c.shape.list.slice().sort(rank);
    c.prefix = toks.slice(0, toks.length - Math.ceil(XAC_CONFLICT * toks.length) + 1);
    for (const w of c.prefix) { const post = index.get(w); if (post) post.push(i); else index.set(w, [i]); }
  });
  const table = { crit, index, truncated };
  if (CTX.READ_CACHE) CTX.XAC_MEMO = { root, table };
  XAC_TABLE_CACHE = tableKey ? { key: tableKey, table } : null;
  return table;
}
// spec_export {format: "catalog"}'s / doctor's pairs. opts.only (a slug): only the pairs involving that feature. → { pairs: [{ kind, reason,
// similarity, a: { feature, id, text }, b, numbers? }] (a = the criterion listed first: feature folder order, then its
// criteria in order), criteria, comparisons, truncated }
function crossFeatureAcs(projectDir, opts = {}) {
  const table = xacTable(projectDir);
  // The pairs depend on the table alone: a table reused across calls (nothing changed) answers from its own memo.
  const mk = opts.only ? "only:" + opts.only : "*";
  if (!table.results) table.results = new Map();
  const memo = table.results.get(mk);
  if (memo) return { ...memo, pairs: memo.pairs.slice() };
  const res = crossFeatureAcsOf(table, opts);
  if (table.results.size >= 256) table.results.clear();
  table.results.set(mk, res);
  return { ...res, pairs: res.pairs.slice() };
}
function crossFeatureAcsOf(table, opts) {
  const { crit, index, truncated: cut } = table;
  let truncated = cut;
  // A declared replacement (either way) is never a duplicate or a conflict: "<slug>/<AC>" (or "<slug>" — a marker outside a criterion).
  const declares = (x, y) => y.declared.includes(x.feature + "/" + x.id) || y.declared.includes(x.feature);
  const pairs = [];
  let comparisons = 0;
  outer: for (let i = 0; i < crit.length; i++) {
    const c = crit[i];
    if (opts.only && c.feature !== opts.only) continue; // only that feature's criteria look up their candidates
    const seen = new Set();
    for (const w of c.prefix) {
      for (const j of index.get(w)) {
        // every unordered pair once: without `only` from its later criterion; with it, from the feature's side
        if (seen.has(j) || (!opts.only && j >= i)) continue;
        seen.add(j);
        const d = crit[j];
        if (d.feature === c.feature) continue;
        if (++comparisons > XAC_MAX_COMPARISONS) { truncated = true; break outer; }
        const p = j < i ? comparePair(d, c, declares) : comparePair(c, d, declares);
        if (!p) continue;
        pairs.push(p);
        if (pairs.length >= XAC_MAX_PAIRS) { truncated = true; break outer; }
      }
    }
  }
  return { pairs, criteria: crit.length, comparisons: Math.min(comparisons, XAC_MAX_COMPARISONS), truncated };
}
function comparePair(a, b, declares) {
  const A = a.shape, B = b.shape;
  const sim = jaccard(A.words, B.words);
  if (sim < XAC_CONFLICT || declares(a, b) || declares(b, a) || a.near.some((t) => b.near.includes(t))) return null;
  // Complementary conditions ("is not verified" / "is verified", "non-admin" / "admin"): each covers the other's case — never
  // a duplicate, never a conflict.
  if (xacOpposed(A.trig, B.trig)) return null;
  const side = (x) => ({ feature: x.feature, id: x.id, text: x.row.text || (x.row.text = acOneLine(x.row.raw, x.id)) });
  const base = { similarity: Math.round(sim * 100) / 100, a: side(a), b: side(b) };
  const trigSim = xacClauseSim(A.trig, B.trig), respSim = xacClauseSim(A.resp, B.resp);
  const alike = trigSim >= XAC_TRIGGER && respSim >= XAC_RESPONSE;
  const numsDiffer = A.nums.length > 0 && B.nums.length > 0 && A.numKey !== B.numKey;
  if (A.neg !== B.neg && alike) return { kind: "conflict", reason: "opposite-modal", ...base };
  if (A.neg === B.neg && numsDiffer && alike) return { kind: "conflict", reason: "different-numbers", ...base, numbers: { a: A.nums, b: B.nums } };
  if (trigSim > XAC_DUPLICATE && respSim > XAC_DUPLICATE && A.neg === B.neg && A.numKey === B.numKey) return { kind: "duplicate", reason: "near-duplicate", ...base };
  return null;
}
// One pair as a line, from `slug`'s side when given ("US-1.AC-2 ↔ billing/US-1.AC-3 (near-duplicate: 86% alike)"), else both qualified.
function crossAcItem(p, slug, lng) {
  const Q = i18n.msg(lng).quality;
  const flip = slug != null && p.a.feature !== slug;
  const [me, other] = flip ? [p.b, p.a] : [p.a, p.b];
  const nums = p.numbers ? (flip ? [p.numbers.b, p.numbers.a] : [p.numbers.a, p.numbers.b]).map((x) => x.join("/")).join(" ↔ ") : "";
  return Q.xacItem(slug != null ? me.id : me.feature + "/" + me.id, other.feature + "/" + other.id, Q.xacKind[p.kind] || p.kind, Q.xacWhy(p.reason, Math.round(p.similarity * 100), nums));
}
// spec_doctor's cross-feature-acs detail for `slug` (its pairs only; at most 6 shown).
function crossAcDoctorDetail(pairs, slug, lng) {
  const Q = i18n.msg(lng).quality;
  const items = pairs.slice(0, 6).map((p) => crossAcItem(p, slug, lng));
  if (pairs.length > 6) items.push(Q.xacMore(pairs.length - 6));
  return Q.xacDoctor(pairs.length, items.join("; "));
}
// SPECS.md's section (only when there is a pair): one line per pair, both sides qualified.
function renderCrossAcsMd(x, lang) {
  if (!x || !x.pairs.length) return "";
  const Q = i18n.msg(lang).quality;
  const icon = { duplicate: "≈", conflict: "⚡" };
  let md = `\n## ⚠ ${Q.xacHeading}\n\n> ${Q.xacIntro}${x.truncated ? " " + Q.xacTruncated : ""}\n\n`;
  for (const p of x.pairs) md += `- ${icon[p.kind] || "•"} ${crossAcItem(p, null, lang)}\n`;
  return md;
}

// --- Q3: the glossary (.specs/steering/glossary.md) ---
// One entry per list item: `- **Customer** — a person or company with a signed contract. _Avoid: client, user_` (a sub-line of
// the item may carry the `_Avoid:_` marker — English-stable in every language). HTML comments and fenced code never hold an
// entry; a [placeholder] term (the stub) is no entry. spec_clarify asks about every avoided word found in the feature's
// requirements.md / design.md (word-matched, case-insensitive, a plural "s" / "es" allowed, outside code spans, fenced code,
// comments and _Marker:_ tags; the glossary's own terms masked first, so "End user" never reads as "user"), doctor warns
// `glossary` with the count, spec_task_brief quotes the entries its task's text and criteria use (bounded). No glossary →
// nothing changes.
const GLOSSARY_FILE = "glossary.md";
const GLOSSARY_MAX_ENTRIES = 300;
const GLOSSARY_MAX_AVOID = 20;
const GLOSSARY_MAX_HITS = 200; // locations recorded per call
const GLOSSARY_BRIEF_MAX = 8;
const GLOSSARY_BRIEF_CHARS = 1500;
const RE_GLOSSARY_ITEM = /^(\s*)(?:[-*+]|\d+[.)])\s+(?:\*\*|__)([^*_\n]{1,120}?)(?:\*\*|__)(.*)$/;
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const foldTerm = (s) => String(s).toLowerCase().replace(/\s+/g, " ").trim();
// → { file, entries: [{ term, definition, avoid: [words] }], total, truncated } | null (no glossary.md). total: the entries the
// file holds; past GLOSSARY_MAX_ENTRIES only the first ones are read (truncated — doctor and clarify say so).
function glossaryEntries(root) {
  const file = path.join(root, "steering", GLOSSARY_FILE);
  const raw = readIfExists(file);
  if (raw == null) return null;
  const entries = [];
  let cur = null, total = 0;
  const flush = () => {
    if (cur) { const e = glossaryEntry(cur); if (e) { total++; if (entries.length < GLOSSARY_MAX_ENTRIES) entries.push(e); } }
    cur = null;
  };
  for (const l of scanTaskLines(steeringFrontMatter(raw).body)) {
    if (l.code) { flush(); continue; }
    const vis = l.vis.slice(0, 2000);
    const m = vis.match(RE_GLOSSARY_ITEM);
    if (m) { flush(); cur = { indent: m[1].length, term: m[2], rest: [m[3]], blank: false }; continue; }
    if (!cur) continue;
    if (!vis.trim()) { cur.blank = true; continue; } // a loose list: an indented paragraph after the blank line still belongs to the item
    if (/^\s*#/.test(vis)) { flush(); continue; }
    const indent = vis.match(/^\s*/)[0].length;
    if (cur.blank && indent <= cur.indent) { flush(); continue; } // after a blank line, only an indented paragraph continues it
    // a sub-line (its own bullet dropped) or a lazy continuation of the item
    if (indent > cur.indent || !RE_LIST_ITEM.test(vis)) cur.rest.push(vis.trim().replace(RE_LIST_ITEM, ""));
    else flush();
  }
  flush();
  return { file, entries, total, truncated: total > entries.length };
}
function glossaryEntry(cur) {
  const term = cur.term.trim().replace(/[:：]\s*$/, "").trim();
  if (!term || /^\[.*\]$/.test(term) || isGenericSlot(term)) return null;
  const avoid = [];
  const seen = new Set([foldTerm(term)]);
  // /_Avoid:[ \t]*([^_]*)_/ read as _Avoid:([^_]*)_ minus the leading blanks: the same matches, without the quadratic
  // rescan of a long blank run.
  const rest = cur.rest.join(" ").replace(/_Avoid:([^_]*)_/gi, (m, list0) => {
    const list = stripStart(list0, unitIn(" \t"));
    for (const w0 of list.split(/[,;]/)) {
      const w = stripEnds(w0.trim(), unitIn("`'\"*“”‘’"), unitIn("`'\"*“”‘’.")).trim(); // /^[`'"*“”‘’]+|[`'"*“”‘’.]+$/g
      if (!w || w.length > 60 || /^\[.*\]$/.test(w) || !/\p{L}/u.test(w) || seen.has(foldTerm(w)) || avoid.length >= GLOSSARY_MAX_AVOID) continue;
      seen.add(foldTerm(w));
      avoid.push(w);
    }
    return " ";
  });
  const def = rest.replace(/^\s*[—–:-]+\s*/, "").replace(/\s+/g, " ").trim().replace(/[.;,]\s*$/, "");
  return { term, definition: !def || /^\[[^\]]*\]$/.test(def) ? "" : def, avoid };
}
const RE_WORD_BEFORE = "(?<![\\p{L}\\p{N}_])", RE_WORD_AFTER = "(?![\\p{L}\\p{N}_])";
// One case-insensitive regex for a word list (longest first; a plural "s" / "es" allowed; spaces match any whitespace).
const wordListRe = (words, capture) => new RegExp(RE_WORD_BEFORE + (capture ? "(" : "(?:") + words.slice().sort((a, b) => b.length - a.length)
  .map((w) => escRe(w).replace(/\s+/g, "\\s+")).join("|") + ")(?:e?s)?" + RE_WORD_AFTER, "giu");
// --- the template text a glossary check never reads ---
// A fresh scaffold is the tool's words, not the user's: "## User Stories", "As a [role]…", the tracks' template criteria ("a
// user of tenant A…"), a slot's own example ("[e.g., 90% of users…]"). Every visible line the templates write — the built-in
// ones (templateCorpus, in the feature's language; pt-BR through toPtBr), the project's (.specs/templates/) and its track packs'
// requirements / design blocks — becomes a line PATTERN: its key (whitespace folded, lower-cased, every number "#") with each
// top-level [bracket] group and {{variable}} a wildcard. A feature's line that IS a pattern is template text; only what fills
// its wildcards is the user's (a slot filled in, "[Title]" → "Client uploads a file"). A template heading also matches
// without its parenthetical ("## User Stories"). Lookup: exact keys in a Set; wildcard patterns by their first / last 8
// literal characters (a pattern with fewer than 4 literal characters hides nothing and is dropped); the match is linear.
const GLOSS_TEMPLATE_LINES = new Map(); // lang → { lines (the ones it was built from), set: { exact, head, tail, loose } } — built-in, process-wide
const glossLineKey = (s) => String(s).replace(/\s+/g, " ").trim().toLowerCase().replace(/\p{N}+(?:[.,]\p{N}+)*/gu, "#");
// A key → { segs: its literal segments around the wildcards (one segment = no wildcard), slots: each wildcard's own template
// text (an untouched slot is no user text) }, or null (unbalanced brackets: exact only).
function glossPatternSegs(key) {
  const segs = [], slots = [];
  let cur = "", depth = 0, wild = false;
  const openWild = () => { if (wild && cur === "") return; segs.push(cur); cur = ""; slots.push(""); wild = true; };
  for (let i = 0; i < key.length; i++) {
    const c = key[i];
    if (c === "[") { if (depth === 0) openWild(); depth++; slots[slots.length - 1] += c; continue; }
    if (depth > 0) { if (c === "]") depth--; slots[slots.length - 1] += c; continue; }
    if (c === "{" && key[i + 1] === "{") {
      const j = key.indexOf("}}", i + 2);
      if (j !== -1) { openWild(); slots[slots.length - 1] += key.slice(i, j + 2); i = j + 1; continue; }
    }
    cur += c;
    wild = false;
  }
  if (depth > 0) return null;
  segs.push(cur);
  return { segs, slots };
}
// A template text's visible lines (or the lines themselves) as patterns — markdown.js glossVisibleLines: ONE visible-lines rule for
// the built-in corpus and the project's own templates.
function glossAddLines(set, text) {
  for (const vis of Array.isArray(text) ? text : glossVisibleLines(text)) {
    const key = glossLineKey(vis);
    if (!key) continue;
    const add = (pt, k) => {
      if (!pt || pt.segs.length === 1) { set.exact.add(k); return; }
      const sg = pt.segs;
      const lit = sg.join("").length;
      const id = sg.join("\u0000") + "\u0001" + pt.slots.join("\u0000");
      if (lit < 4 || set.seen.has(id)) return; // the corpus repeats most lines
      set.seen.add(id);
      const p = { segs: sg, slots: pt.slots, lit };
      const put = (m, x) => { const a = m.get(x); if (a) a.push(p); else m.set(x, [p]); };
      if (sg[0].length >= 8) put(set.head, sg[0].slice(0, 8));
      else if (sg[sg.length - 1].length >= 8) put(set.tail, sg[sg.length - 1].slice(-8));
      else set.loose.push(p);
    };
    add(glossPatternSegs(key), key);
    const paren = key.startsWith("#") ? key.indexOf(" (") : -1; // "## user stories (prioritized — …)" → "## user stories"
    if (paren > 1) add(glossPatternSegs(key.slice(0, paren)), key.slice(0, paren));
  }
}
const glossNewSet = () => ({ exact: new Set(), head: new Map(), tail: new Map(), loose: [], seen: new Set() });
// The built-in template lines of a language as patterns: the visible lines of every text a requirements.md / design.md is scaffolded
// from — markdown.js builtinGlossLines: the trusted corpus's (1.42 perf-8), else rendered — keyed here. Kept per language while
// those lines are the ones it was built from (a corpus dropped mid-process — localeLoaded — hands out new ones: built again).
function glossBuiltinLines(lang) {
  const l = normalizeLang(lang);
  const base = i18n.baseLang(l);
  const lines = builtinGlossLines(base);
  const kept = GLOSS_TEMPLATE_LINES.get(l);
  if (kept && kept.lines === lines) return kept.set;
  const set = glossNewSet();
  glossAddLines(set, l === base ? lines : lines.map((x) => i18n.toPtBr(x))); // pt-BR: the pt lines, each once
  GLOSS_TEMPLATE_LINES.set(l, { lines, set });
  return set;
}
// The project's own: its templates (.specs/templates/) and its track packs' requirements / design blocks (this call's).
function glossProjectLines(projectDir, lang) {
  const set = glossNewSet();
  let any = false;
  for (const f of templateFileList(projectDir)) {
    if (!f.key) continue;
    const text = readTemplateFile(f.abs, projectDir);
    if (text != null) { glossAddLines(set, text); any = true; }
  }
  for (const tr of packTracks()) {
    const pack = packOf(tr);
    if (!pack) continue;
    try { glossAddLines(set, packRequirementsBlock(pack, lang, "", {})); glossAddLines(set, packDesignBlock(pack, lang, {})); any = true; } catch { /* ignore */ }
  }
  return any ? set : null;
}
// A wildcard pattern against a line key → the texts its wildcards cover (a wildcard may be empty), or null. Linear.
function glossSpans(segs, s) {
  const first = segs[0], last = segs[segs.length - 1];
  if (s.length < first.length + last.length || !s.startsWith(first) || !s.endsWith(last)) return null;
  const end = s.length - last.length;
  let pos = first.length;
  const spans = [];
  for (let i = 1; i < segs.length - 1; i++) {
    const at = s.indexOf(segs[i], pos);
    if (at === -1 || at + segs[i].length > end) return null;
    spans.push(s.slice(pos, at));
    pos = at + segs[i].length;
  }
  if (pos > end) return null;
  spans.push(s.slice(pos, end));
  return spans;
}
// A line → the parts the user wrote: [line] (no template line), [] (a template line untouched), or its filled wildcards.
function glossUserParts(line, sets) {
  const key = glossLineKey(line);
  if (!key) return [];
  let best = null;
  for (const set of sets) {
    if (set.exact.has(key)) return [];
    const cands = [].concat(set.head.get(key.slice(0, 8)) || [], set.tail.get(key.slice(-8)) || [], set.loose);
    for (const p of cands) {
      if (best && p.lit <= best.lit) continue;
      const spans = glossSpans(p.segs, key);
      if (spans) best = { lit: p.lit, spans: spans.filter((x, k) => x !== p.slots[k]) }; // an untouched slot: the template's words
    }
  }
  return best ? best.spans.filter((x) => /\p{L}/u.test(x)) : [line];
}
// The avoided words the feature's requirements.md / design.md use → [{ word, term, definition, avoid, count, locations:
// ["requirements.md:12", …] (≤ 5 each) }] in first-seen order. Template text is never read (glossUserParts), nor a template
// slot, a code span, a _Marker:_ tag or a glossary term; `_client_` (underscore emphasis) is the word client (snake_case isn't).
// opts: { projectDir, lang } (the template lines of that language and project; without them, the built-in EN ones).
function glossaryHits(dir, gl, opts = {}) {
  const withAvoid = gl ? gl.entries.filter((e) => e.avoid.length) : [];
  if (!withAvoid.length) return [];
  const byWord = new Map();
  for (const e of withAvoid) for (const w of e.avoid) if (!byWord.has(foldTerm(w))) byWord.set(foldTerm(w), { word: w, entry: e });
  const reAvoid = wordListRe([...byWord.values()].map((x) => x.word), true);
  const reTerm = wordListRe(gl.entries.map((e) => e.term), false);
  const blank = (m) => " ".repeat(m.length);
  const lang = normalizeLang(opts.lang || "en");
  let sets = null; // built on the first line that holds an avoided word (most lines hold none)
  const setsOf = () => sets || (sets = [glossBuiltinLines(lang), opts.projectDir ? glossProjectLines(opts.projectDir, lang) : null].filter(Boolean));
  // A part's own template slots blanked ("[e.g., 90% of users…]" is the template's example, not the user's words).
  const slotless = (s) => (s.includes("[") ? bracketPlaceholders(s, new Set()).reduce((a, p) => a.split(p).join(" ".repeat(p.length)), s) : s);
  const hits = new Map();
  let total = 0;
  for (const file of isChangeDir(dir) ? [CHANGE_FILE] : ["requirements.md", "design.md"]) { // a change: its one file, named as such
    const text = readIfExists(path.join(dir, file));
    if (text == null) continue;
    scanTaskLines(text).forEach((l, i) => {
      if (l.code || total >= GLOSSARY_MAX_HITS) return;
      const line = l.vis.slice(0, 4000);
      reAvoid.lastIndex = 0;
      const any = reAvoid.test(line.replace(/_/g, " ")); // an avoided word on the line at all (underscores as spaces: `_client_` too)
      reAvoid.lastIndex = 0; // matchAll below copies lastIndex
      if (!any) return;
      for (const part of glossUserParts(line, setsOf())) {
        // A template line's filled slot comes lower-cased (its key): a _marker:_ tag is then matched in any case.
        const v = slotless(part).replace(/`[^`\n]*`/g, blank).replace(part === line ? /_[A-Z][A-Za-z ]{1,30}:[^_\n]*_/g : /_[A-Za-z][A-Za-z ]{1,30}:[^_\n]*_/g, blank)
          .replace(/(?<![\p{L}\p{N}_])_{1,2}(?=[\p{L}\p{N}])/gu, " ").replace(/(?<=[\p{L}\p{N}])_{1,2}(?![\p{L}\p{N}_])/gu, " ") // _client_ → client
          .replace(reTerm, blank);
        for (const m of v.matchAll(reAvoid)) {
          const x = byWord.get(foldTerm(m[1]));
          if (!x) continue;
          const k = foldTerm(x.word);
          const h = hits.get(k) || { word: x.word, term: x.entry.term, definition: x.entry.definition, avoid: x.entry.avoid, count: 0, locations: [] };
          h.count++;
          total++;
          const loc = `${file}:${i + 1}`;
          if (h.locations.length < 5 && !h.locations.includes(loc)) h.locations.push(loc);
          hits.set(k, h);
        }
      }
    });
  }
  return [...hits.values()];
}
// The glossary entries a text uses (a term or an avoided word, word-matched) — the task brief's, bounded by count and size.
function briefGlossary(root, text) {
  const gl = glossaryEntries(root);
  if (!gl || !gl.entries.length) return { items: [], omitted: [] };
  const items = [], omitted = [];
  let budget = GLOSSARY_BRIEF_CHARS;
  for (const e of gl.entries) {
    if (!wordListRe([e.term, ...e.avoid], false).test(text)) continue;
    const size = e.term.length + e.definition.length + e.avoid.join(", ").length + 20;
    if (items.length < GLOSSARY_BRIEF_MAX && size <= budget) { items.push(e); budget -= size; } else omitted.push(e.term);
  }
  return { items, omitted };
}

// every design weighs its choices: the core "Alternatives & Trade-offs" and "Risks" sections, found by weighSection()
// (a synonym that NAMES the heading — see below), so hand-written and PT/ES designs are recognized. Doctor only WARNS
// (design-tradeoffs / design-risks) — never an approval check — and only on a design not approved yet or approved by 1.17+
// (`weigh: true` on the approval, A review 3): a design approved before 1.17 is never flagged. A fresh scaffold's sections are
// template slots, which the placeholder gate already refuses at the design approval like every other template section.
// A plain "Decisions" heading is NOT a trade-offs section (A review 6): the execplan / fluidplan imports write `## Decisions` — a
// decision LOG (what was chosen, D-1…), not the options weighed; reading its entries as options would pass one-entry logs as
// "few" and multi-entry logs as weighed. "Key decisions" / "Design decisions" (an ADR / MADR habit) are.
const TRADEOFFS_SYN = ["alternatives", "alternatives considered", "considered alternatives", "analysis of alternatives", "trade-offs", "trade-off",
  "tradeoffs", "tradeoff", "trade offs", "trade off", "trade-off analysis", "tradeoff analysis", "trade off analysis", "options", "options considered",
  "considered options", "design alternatives", "design options", "key decisions", "key design decisions", "design decisions",
  "alternativas", "alternativas consideradas", "análise de alternativas", "analise de alternativas", "compromissos", "opções", "opcoes",
  "opções consideradas", "opcoes consideradas", "decisões e alternativas", "decisoes e alternativas", "decisões-chave", "decisoes-chave",
  "decisões chave", "decisoes chave", "decisões principais", "decisoes principais", "decisões de design", "decisoes de design",
  "compensaciones", "concesiones", "compromisos", "opciones", "opciones consideradas", "análisis de alternativas", "analisis de alternativas",
  "decisiones y alternativas", "decisiones clave", "decisiones principales", "decisiones de diseño", "decisiones de diseno"];
const RISKS_SYN = ["risks", "risk", "known risks", "key risks", "main risks", "open risks", "risk register", "risk assessment", "risk analysis",
  "risk matrix", "risk log", "riscos", "risco", "riscos conhecidos", "principais riscos", "análise de riscos", "analise de riscos",
  "avaliação de riscos", "avaliacao de riscos", "matriz de riscos", "registo de riscos", "registro de riscos",
  "riesgos", "riesgo", "riesgos conocidos", "principales riesgos", "análisis de riesgos", "analisis de riesgos", "evaluación de riesgos",
  "evaluacion de riesgos", "matriz de riesgos", "registro de riesgos"];
// every design names what it REUSES: the core "Reuse & Integration" section (the existing modules / components /
// helpers / services it uses, what it extends, what is new and why nothing existing fits, where the new code lives). Found by
// weighSection() like the two above; "Integration points" is the brownfield habit (and integration-plan.md's own heading — a
// brownfield feature's filled Integration Points stand in for a missing or empty design section, designReuseFallback()).
// Never a bare "integration" (Integration tests…) nor "existing" alone.
const REUSE_SYN = ["reuse", "code reuse", "reuse of existing code", "reused components", "reused code", "reusing existing code",
  "existing components", "existing code", "existing modules", "existing services", "existing helpers", "existing building blocks",
  "integration points", "integration with existing code", "integration with the existing system", "integration with the existing code",
  "reutilização", "reutilizacao", "reaproveitamento", "reúso", "reuso", "componentes existentes", "código existente", "codigo existente",
  "módulos existentes", "modulos existentes", "serviços existentes", "servicos existentes", "pontos de integração", "pontos de integracao",
  "integração com o existente", "integracao com o existente", "integração com o código existente", "integracao com o codigo existente",
  "integração com o sistema existente", "integracao com o sistema existente", // R review 6: the EN "… with the existing system"'s twins
  "reutilización", "reutilizacion", "aprovechamiento", "servicios existentes", "puntos de integración",
  "puntos de integracion", "integración con lo existente", "integracion con lo existente", "integración con el código existente",
  "integracion con el codigo existente", "integración con el sistema existente", "integracion con el sistema existente"];
// 1.41: what number can get worse while every test stays green (a bundle's size, a p95, queries per request, tokens per call) — a
// size m / l design's `## Silent Regressions` section: a row per METRIC line a project check prints (engine/metric.js — spec_finish
// compares it with the last finish that recorded it), or "None — why". Its own heading: never "Metrics" alone (+saas Observability's).
const SILENT_SYN = ["silent regressions", "silent regression", "silent metrics", "regression metrics", "metrics that regress silently",
  "regressões silenciosas", "regressoes silenciosas", "regressão silenciosa", "regressao silenciosa", "métricas de regressão", "metricas de regressao",
  "regresiones silenciosas", "regresión silenciosa", "regresion silenciosa", "métricas de regresión", "metricas de regresion"];
// [id, synonyms, the fewest entries that count as weighed, the approval stamp the check needs, m / l only]: a decision needs at
// least two options; one honest line about the risks (a table row, a bullet, or "no material risk, because X") is enough, and so is
// one about reuse ("Greenfield: nothing to reuse yet") and one about silent regressions ("None — the feature changes no measured
// path"). The stamp: a design approval made before a check existed never has it, and is never flagged by that check — `weigh`
// (trade-offs, risks), `reuse`, `silent`. A 1.17 / 1.18 approval (weigh without reuse) is still held to the trade-offs and risks,
// never to the reuse section. design-silent-regressions (1.41) runs only for a design whose size gates (opts.gate — m / l): a warn,
// never a refusal, never an upgrade to-do (DESIGN_WEIGH_IDS).
const DESIGN_WEIGH = [["design-tradeoffs", TRADEOFFS_SYN, 2, "weigh"], ["design-risks", RISKS_SYN, 0, "weigh"], ["design-reuse", REUSE_SYN, 0, "reuse"],
  ["design-silent-regressions", SILENT_SYN, 0, "silent", true]];
const DESIGN_WEIGH_IDS = new Set(DESIGN_WEIGH.map(([id]) => id));
// The release each stamp arrived with (the "approved before X" note) — approvePhase stamps every key here on a design approval.
// `reuseGate` (1.28): the Reuse & Integration section is an APPROVAL check of a size m / l design (designReuseGated) — doctor fails
// it there, the design gate refuses it; a design approved before (no stamp) keeps the warning, never failed retroactively.
const DESIGN_WEIGH_STAMPS = { weigh: "1.17", reuse: "1.19", reuseGate: "1.28", silent: "1.41" };
// Is the Reuse & Integration section a gate for this feature? A plain feature of size m / l (the full chain) — never a bugfix, a
// spike, a change, an unsized feature or size s / xs (a warning there, as before).
const designReuseGated = (kind, size) => (kind || "feature") === "feature" && (size === "m" || size === "l");
// A weigh heading NAMES its section (A review 6): after the heading lead (numbering, an emoji, a marker) the synonym is the whole
// heading, or it is followed by a separator ( : , ; ( [ / & + | — – . or a spaced hyphen) or a connector word (and / or / vs / for /
// of … e / ou / de … y / o / en …) — never a modifier: "## Risk-based rate limiting", "## Options parser", "## Riskiest
// assumptions" are other sections. Trailing emphasis, emoji or closing #s are fine (no letter or digit after the synonym).
const RE_WEIGH_HEADING_REST = /^(?:[^\p{L}\p{N}]*$|\s*[:,;(\[/&+|—–.]|\s+-(?=\s|$)|\s+(?:and|or|vs|versus|for|of|to|in|on|per|with|e|ou|de|do|da|dos|das|para|por|em|no|na|com|y|o|u|del|en|con)(?![\p{L}\p{N}]))/u;
// The test on a heading's text (a headingEntries entry — ATX or setext; the caller keeps the H1 out).
function weighTextMatches(text, syns) {
  let t = String(text).toLowerCase();
  const lead = headingLeadRe();
  for (let prev = null; prev !== t;) { prev = t; t = t.replace(lead, ""); }
  return syns.some((s) => t.startsWith(s) && RE_WEIGH_HEADING_REST.test(t.slice(s.length)));
}
// A weigh section's body (up to the next heading of its level or above) or null. An unmarked heading wins over one carrying a
// track marker ("## [DIST] Risks" is a track's section, the core one is the design's own); fenced code never holds a heading.
function weighSection(md, syns) {
  const h = weighSectionHead(md, syns);
  return h ? h.body : null;
}
// The section weighSection reads → { level, title (atxHeading's trimmed text — designSections' title for a `##` one), body }
// or null. (R review 2: the brief leaves THIS section — never another one a synonym names — out of "Design context", and only
// when its Reuse part quotes all of it.)
// The headings come from the ONE heading reader (headingEntries: never in a comment or a fence, setext and indented
// ATX too): a "## Risks" section commented out read as written. The title is the entry's text (closing "#"s dropped) — as
// designSections reads it.
function weighSectionHead(md, syns) {
  const lines = String(md || "").split(/\r?\n/);
  const index = headingEntries(lines);
  const heads = index.filter((h) => h.level >= 2 && weighTextMatches(h.text, syns));
  if (!heads.length) return null;
  const MARKERS = markerTracks().map((t) => trackMarker(t));
  const start = heads.find((h) => !MARKERS.some((mk) => h.text.includes(mk))) ?? heads[0];
  const end = index.find((h) => h.i > start.i && h.level <= start.level);
  return { level: start.level, title: start.text, body: lines.slice(start.body, end ? end.i : lines.length).join("\n") };
}
// A unit's text is a generic slot word (TODO, TBD, TBC, FIXME, "…", "a definir" — isGenericSlot; "Pending", "[TBD]" — 1.24 review 6,
// genericAnswer, writtenContent's rule), emphasis and trailing punctuation aside: a Risks section saying "Pending." is no answer.
const genericUnit = (s) => genericAnswer(s);
// What a design section holds (A review 6): `entries` = table data rows (a table's header and separator rows skipped) + list items
// at the section's outermost list level (indented up to 3 spaces; deeper ones are that item's pros / cons) — or, when that is
// more, its sub-headings / bold-led paragraphs (one "### Option A" or "**Option A — …**" per option); `proseWords` = the words
// of its other lines (a paragraph); `generic` = units holding only a generic slot word (a bare TODO / TBD), never counted.
// Comments and fenced code never count. Linear.
function designBody(body) {
  let rows = 0, heads = 0, proseWords = 0, generic = 0, inTable = false;
  const items = [];
  for (const l of stripFencedCode(stripHtmlComments(body || "")).split(/\r?\n/)) {
    if (!l.trim()) { inTable = false; continue; }
    if (/^\s*\|/.test(l)) {
      if (!inTable) { inTable = true; continue; } // the header row
      if (/^[\s|:-]+$/.test(l)) continue; // the separator row
      const cells = l.split("|").map((c) => c.trim()).filter((c) => /[\p{L}\p{N}]/u.test(c));
      if (!cells.length) continue; // an empty row
      if (cells.every(genericUnit)) generic++; else rows++;
      continue;
    }
    inTable = false;
    const li = l.match(/^( *)(?:[-*+]|\d+[.)])\s+(\S.*)$/);
    if (li) { if (genericUnit(li[2])) generic++; else items.push(li[1].length); continue; }
    // (?=[^*\n]*\p{L}): the bold run's letter found by one look ahead — [^*\n]*\p{L}[^*\n]* backtracked quadratically
    if (/^#{3,6}\s+\S/.test(l) || /^ {0,3}\*\*(?=[^*\n]*\p{L})[^*\n]*\*\*/u.test(l)) { heads++; continue; }
    if (genericUnit(l)) { generic++; continue; }
    proseWords += (l.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) || []).length;
  }
  const top = items.reduce((a, n) => Math.min(a, n), Infinity);
  const listed = top <= 3 ? items.filter((n) => n < top + 2).length : 0;
  return { entries: Math.max(rows + listed, heads), proseWords, generic };
}
// A trade-offs section with no option list passes on a written paragraph of at least this many words: the options weighed in
// prose, or the honest "No key decision here: the feature only reads existing data" (A review 6 — the escape Risks has).
const WEIGH_PROSE_WORDS = 3;
// One section's state: missing · template (a slot or the TODO sentinel left, or nothing but a generic TODO / TBD) · empty (blank,
// or a table's header and separator alone) · few (fewer entries than `min`) · filled. Trade-offs: ≥ 2 entries, or no entry and a
// written paragraph (prose); risks: any entry or any prose.
function designWeighState(design, syn, min) {
  const body = weighSection(design || "", syn);
  if (body == null) return { status: "missing", entries: 0 };
  if (RE_TODO_SENTINEL.test(body) || placeholderReport(body).length) return { status: "template", entries: 0 };
  const b = designBody(body);
  if (!b.entries && !b.proseWords) return { status: b.generic ? "template" : "empty", entries: 0 };
  if (b.entries >= Math.max(min, 1)) return { status: "filled", entries: b.entries };
  if (!b.entries && b.proseWords >= (min ? WEIGH_PROSE_WORDS : 1)) return { status: "filled", entries: 0, prose: true };
  return { status: "few", entries: b.entries };
}
// a brownfield feature's integration-plan.md: its filled "Integration Points" (the existing components / modules the
// feature touches — REUSE_SYN names that heading) answer the reuse question when the design has no Reuse & Integration section
// or leaves it empty. A design section still holding its template slots stays a warn (the placeholder gate owns it).
function designReuseFallback(integrationPlan) {
  if (integrationPlan == null) return null;
  const st = designWeighState(integrationPlan, REUSE_SYN, 0);
  return st.status === "filled" ? st : null;
}
// The doctor checks over an (active) design → [{ id, status: pass | warn, detail, state, entries }] — design-tradeoffs,
// design-risks, design-reuse (DESIGN_WEIGH order). A design approved before a check existed (A review 3) — what that check
// would warn passes, with a note: the sections are asked of a design from its next approval on, never of one already signed off
// (a finished feature following the advice would re-open its re-review, changed-since-approval, stale finish and execution
// sign-off). opts.approval = the design approval record (approvals.design) — each check reads its own stamp (`weigh` / `reuse`);
// opts.legacy = true (the 1.17 form) treats every check as approved before it. opts.integrationPlan = integration-plan.md's text
// (designReuseFallback — state "integration"). opts.gate = the feature's size when its Reuse & Integration is an approval check
// (designReuseGated — m / l): design-reuse then FAILS where it would warn — unless the approval predates the rule (no `reuseGate`
// stamp): a warn naming the rule, asked from its next approval on (1.28).
// a SIZE S design merges the three into ONE section, "Decisions, reuse & risks" (the sized builders write it): a
// design with none of the three sections of its own and that merged one has each check read it — one entry or a line of prose
// answers each (min 0: "nothing to reuse", "no alternative worth weighing", "no material risk" are answers).
const WEIGH_MERGED_SYN = ["decisions, reuse & risks", "decisions, reuse and risks", "decisões, reutilização e riscos", "decisoes, reutilizacao e riscos",
  "decisiones, reutilización y riesgos", "decisiones, reutilizacion y riesgos"];
function designWeighChecks(design, lang, opts = {}) {
  const W = i18n.msg(lang).designWeigh;
  const approval = isRecord(opts.approval) ? opts.approval : null;
  const merged = weighSection(design || "", WEIGH_MERGED_SYN) != null;
  return DESIGN_WEIGH.filter((w) => !w[4] || opts.gate).map(([id, syn, min, stamp, sized]) => {
    const own = !merged || sized || weighSection(design || "", syn) != null; // (the size-S merged section never answers an m / l question)
    let st = own ? designWeighState(design, syn, min) : designWeighState(design, WEIGH_MERGED_SYN, 0);
    if (id === "design-reuse" && (st.status === "missing" || st.status === "empty")) {
      const fb = designReuseFallback(opts.integrationPlan);
      if (fb) st = { status: "integration", entries: fb.entries };
    }
    const detail = W[id][st.status](st.entries, min);
    if (st.status === "integration") return { id, status: "pass", detail, state: st.status, entries: st.entries };
    const legacy = opts.legacy === true || (approval != null && approval[stamp] !== true);
    if (st.status !== "filled" && legacy) return { id, status: "pass", detail: W.legacyApproval(detail, DESIGN_WEIGH_STAMPS[stamp]), state: st.status, entries: st.entries, legacy: true };
    if (st.status !== "filled" && id === "design-reuse" && opts.gate) {
      // approved before the rule: the warning it had, saying what its next approval asks
      if (approval != null && approval.reuseGate !== true) return { id, status: "warn", detail: W.reuseGateLegacy(detail, opts.gate), state: st.status, entries: st.entries, gateLegacy: true };
      return { id, status: "fail", detail: W.reuseGate(detail, opts.gate), state: st.status, entries: st.entries };
    }
    return { id, status: st.status === "filled" ? "pass" : "warn", detail, state: st.status, entries: st.entries };
  });
}

// the task brief's "Reuse" section: search before you write, starting where the plan points. Two bounded parts:
// the design's Reuse & Integration entries that name this task's files (the file, a sibling in its folder, a folder above it),
// its folders or its acceptance criteria; and the existing source files in the folders of its _Implements:_ targets (names
// only) — where a duplicate would most likely hide. Read-only: one bounded directory read per folder, never a walk, never a
// file's content. The paths come from spec text, so only a reference INSIDE the project reaches the file system, decided on its
// text first (R review 1): a network path (isNetworkPath — `//host/share/x.ts`: a stat opens an SMB connection to the host the
// spec names, hanging on an unreachable one and, on Windows, sending the user's NTLM credentials), an absolute path elsewhere or
// a `..` out of the project names nothing here. Inside, nothing is followed through a link (R review 3): each segment below the
// project root is lstat'ed, and a symlink or a junction on the way (it may lead out of the project, or to a share) stops there.
const BRIEF_REUSE_MAX_ENTRIES = 8; // design entries quoted…
const BRIEF_REUSE_CHARS = 1500; // …and their size
const BRIEF_REUSE_MAX_FILES = 15; // nearby source files listed
const BRIEF_REUSE_MAX_DIRS = 5; // folders read (the task's targets' own)
const BRIEF_REUSE_DIR_ENTRIES = 1000; // directory entries read per folder (a bigger folder: `more` is a lower bound — `truncated`)
// A path-like token of an entry ("src/lib/money.ts", "src/features/checkout/") — every repetition starts with its '/', and a
// match starts only at a token boundary (the look-behind): a long run with no '/' is tried once, never from each character.
const RE_REUSE_PATH = /(?<![\p{L}\p{N}_.@~-])[\p{L}\p{N}_.@~-]+(?:\/[\p{L}\p{N}_.@~-]+)+\/?/gu;
// The section's units: a table's data rows (its header and separator skipped), the outermost list items (a deeper line joins
// its item), every other paragraph line. Comments and fenced code never count; a unit still holding a template slot is none.
function reuseUnits(body) {
  const units = [];
  let inTable = false, top = null;
  for (const l of stripFencedCode(stripHtmlComments(body || "")).split(/\r?\n/)) {
    if (!l.trim()) { inTable = false; continue; }
    if (/^\s*\|/.test(l)) {
      if (!inTable) { inTable = true; continue; } // the header row
      if (!/^[\s|:-]+$/.test(l)) units.push(l.trim()); // the separator row skipped
      continue;
    }
    inTable = false;
    const li = l.match(/^( *)(?:[-*+]|\d+[.)])\s+\S/);
    if (li && top != null && li[1].length > top && units.length) { units[units.length - 1] += " " + l.trim(); continue; }
    if (li) top = li[1].length;
    units.push(l.trim());
  }
  return units.filter((u) => /[\p{L}\p{N}]/u.test(u) && !genericUnit(u) && !placeholderReport(u).length);
}
// An _Implements:_ reference's project-relative spelling (forward slashes) when it lies inside the project — decided on the
// TEXT, never an fs call — else null: a network path, an absolute path elsewhere, a `..` out of the project, the root itself.
function reuseInsideRel(root, rel) {
  if (isNetworkPath(rel)) return null;
  const abs = path.resolve(root, rel);
  return abs !== root && isInsideDir(root, abs) ? toPosix(path.relative(root, abs)) : null;
}
// What a project-relative path is on disk, reached WITHOUT following a link: "dir" · "file" · "other" · "missing" · "link" (a
// symlink or a junction — lstat reports both — on the way or at the end: never followed). Iterative, one lstat per segment and
// call (`memo`, shared by the brief's references); it stops at the first segment that is no folder.
function reuseProbe(root, rel, memo) {
  const segs = rel.split("/");
  let cur = "";
  for (let i = 0; i < segs.length; i++) {
    cur = i ? cur + "/" + segs[i] : segs[i];
    let kind = memo.get(cur);
    if (kind === undefined) {
      try {
        const st = fs.lstatSync(path.join(root, cur));
        kind = st.isSymbolicLink() ? "link" : st.isDirectory() ? "dir" : st.isFile() ? "file" : "other";
      } catch { kind = "missing"; }
      memo.set(cur, kind);
    }
    if (i === segs.length - 1) return kind;
    if (kind !== "dir") return kind === "link" ? "link" : "missing"; // a file, or nothing, where a folder should be
  }
  return "missing";
}
// The task's targets as the design would name them: file keys, their folders (a folder target is its own), the literal folder
// of a glob; basenames of 5+ characters for an entry that names a file without its path. Only references inside the project
// (reuseInsideRel), keyed by their project-relative spelling — an absolute path into the project matches the design's relative one.
function reuseTargets(projectDir, implementsList) {
  const root = path.resolve(projectDir);
  const keys = new Set(), dirs = new Set(), bases = new Set(), rels = [], memo = new Map();
  for (const ref of implementsList || []) {
    let rel = implementsRel(ref);
    if (!rel) continue;
    const glob = isImplementsGlob(rel);
    if (glob) { // src/**/*.ts → its literal folder, src
      const segs = rel.split("/");
      rel = segs.slice(0, segs.findIndex((seg) => isImplementsGlob(seg))).join("/");
      if (!rel) continue;
    }
    rel = reuseInsideRel(root, rel);
    if (rel == null) continue; // outside the project, or a network path: no fs call, no target
    const key = FOLD_CASE ? rel.toLowerCase() : rel;
    const folder = glob || /\/\s*`?\s*$/.test(String(ref).replace(/\\/g, "/")) || reuseProbe(root, rel, memo) === "dir";
    if (!glob) keys.add(key);
    if (folder) dirs.add(key);
    else {
      const d = path.posix.dirname(key);
      if (d !== ".") dirs.add(d);
      const b = path.posix.basename(key);
      if (b.length >= 5) bases.add(b);
    }
    rels.push({ rel, folder });
  }
  return { root, keys, dirs, bases, rels, memo };
}
function reuseEntryMatches(unit, t, acRe) {
  if (acRe && acRe.test(unit)) return true;
  for (const m of unit.matchAll(RE_REUSE_PATH)) {
    const k = implementsKey(m[0]);
    if (!k) continue;
    if (t.keys.has(k) || t.dirs.has(k)) return true; // the task's file, or its folder
    const d = path.posix.dirname(k);
    if (d !== "." && t.dirs.has(d)) return true; // a sibling in the task's folder
    for (const f of t.keys) if (f.startsWith(k + "/")) return true; // a folder above the task's file
  }
  if (!t.bases.size) return false;
  const low = FOLD_CASE ? unit.toLowerCase() : unit;
  for (const b of t.bases) { // a file named without its path: word-bounded, not the tail of another path
    for (let i = low.indexOf(b); i !== -1; i = low.indexOf(b, i + 1)) {
      const before = low[i - 1], after = low[i + b.length];
      if ((before === undefined || !/[\p{L}\p{N}_./-]/u.test(before)) && (after === undefined || !/[\p{L}\p{N}_]/u.test(after))) return true;
    }
  }
  return false;
}
// A folder's first `max` entries (Dirents, in the file system's order) and whether it holds more: opendir reads them in
// batches, so a 100,000-entry folder costs what its first `max` do (readdirSync read them all, then sliced). null: unreadable.
function readDirBounded(dir, max) {
  let d;
  try { d = fs.opendirSync(dir, { bufferSize: 128 }); } catch { return null; }
  const entries = [];
  let truncated = false;
  try {
    for (let e = d.readSync(); e !== null; e = d.readSync()) {
      if (entries.length >= max) { truncated = true; break; }
      entries.push(e);
    }
  } catch { /* the entries read so far stand */ }
  try { d.closeSync(); } catch { /* already closed */ }
  return { entries, truncated };
}
// The existing source files (GUARD_CODE_EXT) next to the task's targets — the target folder itself, else the target file's
// folder (a top-level file's: the project root) — its own files left out; dot files and ignored folders (SCAN_IGNORE:
// node_modules, .specs…) never read; a folder the plan creates doesn't exist yet and lists nothing; one reached through a link
// is never read (reuseProbe). Non-test files first, then by path. `more` counts the files found beyond the cap; `truncated`: a
// folder held more than BRIEF_REUSE_DIR_ENTRIES entries, so `more` is a lower bound (R review 4).
function reuseNearbyFiles(t) {
  const folders = [];
  for (const { rel, folder } of t.rels) {
    if (folders.length >= BRIEF_REUSE_MAX_DIRS) break;
    const up = path.posix.dirname(rel);
    const relDir = folder ? rel : up === "." ? "" : up;
    if (folders.includes(relDir)) continue;
    if (relDir && relDir.split("/").some((seg) => SCAN_IGNORE.has(seg) || seg.startsWith("."))) continue;
    if (!relDir || reuseProbe(t.root, relDir, t.memo) === "dir") folders.push(relDir);
  }
  const found = new Set();
  let truncated = false;
  for (const relDir of folders) {
    const r = readDirBounded(relDir ? path.join(t.root, relDir) : t.root, BRIEF_REUSE_DIR_ENTRIES);
    if (!r) continue;
    if (r.truncated) truncated = true;
    for (const e of r.entries) {
      if (!e.isFile() || e.name.startsWith(".") || !GUARD_CODE_EXT.has(path.extname(e.name).toLowerCase())) continue;
      const rel = relDir ? relDir + "/" + e.name : e.name;
      if (!t.keys.has(FOLD_CASE ? rel.toLowerCase() : rel)) found.add(rel);
    }
  }
  // The first BRIEF_REUSE_MAX_FILES in (non-test first, then path) order: walked in path order, a test file is asked for only
  // until that many non-test files are found — never isTestCodePath over a whole 1,000-entry folder.
  const all = [...found].sort();
  const code = [], tests = [];
  for (const f of all) {
    if (code.length >= BRIEF_REUSE_MAX_FILES) break;
    if (!isTestCodePath(f)) code.push(f);
    else if (tests.length < BRIEF_REUSE_MAX_FILES) tests.push(f);
  }
  const files = code.concat(tests).slice(0, BRIEF_REUSE_MAX_FILES);
  return { files, more: Math.max(0, all.length - BRIEF_REUSE_MAX_FILES), truncated };
}
// R review 2 — the design section the brief's Reuse part stands in for, left out of "Design context": weighSection's pick, a `##`
// heading (designSections splits on those), and only when the Reuse part quotes ALL of it — every entry of the very body Design
// context would show, in order, none omitted — and it holds no fenced code (an entry never carries one). null otherwise: the
// section then goes through the needle selection like any other, so a 1.18 design's "## Integration Points" (a handler with its
// contract bullets) is quoted whole as in 1.18, and another section a synonym names ("Existing code") is never touched.
function reuseQuotedSection(sections, design, reuse) {
  if (!reuse || !reuse.entries.length || reuse.omitted) return null;
  const head = weighSectionHead(design || "", REUSE_SYN);
  if (!head || head.level !== 2) return null;
  const s = sections.find((x) => x.title === head.title);
  if (!s || stripFencedCode(s.body) !== s.body) return null;
  const units = reuseUnits(s.body);
  return units.length === reuse.entries.length && units.every((u, i) => u === reuse.entries[i]) ? s : null;
}
// → { state (the design section's: missing · template · empty · filled — designWeighState), total (its real entries), entries
// (the ones naming this task, bounded), omitted (matching ones left out for size), files, more (nearby files beyond the cap),
// truncated (only when true: a folder was read up to its cap — `more` is "at least") }.
function briefReuse(projectDir, design, implementsList, acIds) {
  // a size S design's merged "Decisions, reuse & risks" section answers for a Reuse section it doesn't have
  const syn = design != null && weighSection(design, REUSE_SYN) == null && weighSection(design, WEIGH_MERGED_SYN) != null ? WEIGH_MERGED_SYN : REUSE_SYN;
  const body = design == null ? null : weighSection(design, syn);
  const state = design == null ? "missing" : designWeighState(design, syn, 0).status;
  const t = reuseTargets(projectDir, implementsList);
  const acRe = (acIds || []).length ? new RegExp("(?<![\\p{L}\\p{N}_.-])(?:" + acIds.map(escRe).join("|") + ")(?!\\d)", "u") : null;
  const units = state === "filled" && body != null ? reuseUnits(body) : [];
  const entries = [];
  let omitted = 0, budget = BRIEF_REUSE_CHARS;
  for (const u of units) {
    if (!reuseEntryMatches(u, t, acRe)) continue;
    if (entries.length < BRIEF_REUSE_MAX_ENTRIES && u.length <= budget) { entries.push(u); budget -= u.length; } else omitted++;
  }
  const near = reuseNearbyFiles(t);
  return { state, total: units.length, entries, omitted, files: near.files, more: near.more, ...(near.truncated ? { truncated: true } : {}) };
}

// ---------------------------------------------------------------------------
// The design-system registry (1.35) — .specs/steering/design-system.md
// ---------------------------------------------------------------------------
// ONE inventory every +ui feature builds from: the components (name · path · variants · notes) and the tokens (name · value ·
// use), plus English-stable markers — `_Token sources: a, b_` (the files that define the tokens), `_Libraries: a, b_` (the
// third-party UI libraries the project builds on, whose components are not listed one by one) and, in a component's row,
// `_From: <feature>_` (the feature whose finish added it). A steering stub like glossary.md (steering_scaffold — seeded from the
// code by engine/design-system.js; init never creates it), deliberately NOT a track steering file: it grows with every feature,
// and a file the approvals fingerprint would flag every approved +ui feature on each new row. Its readers: doctor's
// `ui-design-system` (a feature's [UI] Design System Usage rows against it — an approval check at size m / l), the task brief's
// Design system part, spec_scan {designSystem: true} and spec_finish (the New components join it).
const DESIGN_SYSTEM_FILE = "design-system.md";
const DS_MAX_COMPONENTS = 500; // registry rows read in full (`truncated` past them — doctor says so; every name is still known)
const DS_MAX_TOKENS = 1000;
const DS_MAX_USAGE_ROWS = 100; // a feature's usage rows read
const DS_CELL_MAX = 200; // a cell's characters kept
const DS_USAGE_CELL = 4000; // a usage row's component cell read: several components may share one, each bounded by DS_CELL_MAX
const DS_SINCE = "1.35"; // the release the check came with: a design approved before (no `designSystem` stamp) is never flagged
const DS_BRIEF_MAX = 12; // components the brief quotes…
const DS_BRIEF_CHARS = 1500; // …and their size
const DS_BRIEF_UNITS = 400; // (1.39) the units table's rows the brief quotes, their characters — a bound of its own
const DS_NAME_MAX = 40; // a longer name is compared with none (no component is called that)
const DS_NEAR_ROWS = 30; // usage rows that pay a name comparison against the registry (past them: the exact name only)
// (1.38) The units table — the team's convention of the units each property takes (a report, never a default): its first
// header cell names properties (RE_DS_PROPERTY_HEAD), a column whose header STARTS with Units holds CSS units (RE_DS_COL.units
// — by its header ONLY, never by place), else (1.39, 1.38.0 review 1's T3) the first whose header holds the WORD
// (RE_DS_UNITS_WORD: `Allowed units`; never `Community`, `Unitless`, PT `Valor unitário`). A table so headed whose cells hold
// no CSS unit is not one (a component's props table: `| Property |
// Type | Default |`). CSS_UNITS: the CSS Values 4 lengths, `%` and `fr` — a closed list; another word of a units cell is dropped
// (`rems`), and a row left with none is not read (`unread`, by its first cell). Either header is read as the ALLOWED units
// (`Avoid units` too — no polarity: steering-templates.md says the column lists the allowed ones).
const RE_DS_PROPERTY_HEAD = /^(?:propert(?:y|ies)|propriedades?|propiedad(?:es)?)$/i;
const CSS_UNITS = new Set(["px", "cm", "mm", "q", "in", "pt", "pc", "em", "rem", "ex", "rex", "cap", "rcap", "ch", "rch", "ic", "ric", "lh", "rlh",
  "vw", "vh", "vi", "vb", "vmin", "vmax", "svw", "svh", "svi", "svb", "svmin", "svmax", "lvw", "lvh", "lvi", "lvb", "lvmin", "lvmax",
  "dvw", "dvh", "dvi", "dvb", "dvmin", "dvmax", "cqw", "cqh", "cqi", "cqb", "cqmin", "cqmax", "%", "fr"]);
const DS_UNIT_ROWS = 50; // units table rows read (past them: `past`, a count)
const RE_DS_UNIT_PROP = /^[a-z](?:[a-z-]*[a-z])?(?:-\*)?$/; // a property, or `prefix-*` (never a custom property: `--gap`)
// a units table cell's words, lower-cased: code spans and emphasis out (never the `*` of `margin-*`)
const dsUnitWords = (c) => String(c == null ? "" : c).slice(0, DS_CELL_MAX * 2).replace(/[`_]|(?<!-)\*/g, " ").toLowerCase().split(/[\s,;·/|]+/).filter(Boolean);
// A table's first header cell names what its rows are (EN / PT / ES); the other columns are found by their header, else by place.
const RE_DS_COMPONENT_HEAD = /^component(?:e|es|s)?$/i;
const RE_DS_TOKEN_HEAD = /^tokens?$/i;
const RE_DS_COL = {
  path: /^(?:path|where|file|location|caminho|onde|ficheiro|arquivo|localiza|ruta|d[oó]nde|archivo|ubicaci)/i,
  variants: /^varia/i,
  value: /^val/i,
  use: /^(?:use|usage|uso|utiliza|para)/i,
  units: /^(?:units?|unidad(?:es?)?)\b/i, // (1.38: the units table's — EN / PT / ES)
};
// (1.39) …the units column's second tier: the word anywhere in its header, a whole word — its edges no letter, digit or `_`
// of any script (`\b` is ASCII: `unitário` would end at its `á`)
const RE_DS_UNITS_WORD = /(?<![\p{L}\p{N}_])(?:units?|unidad(?:es?)?)(?![\p{L}\p{N}_])/iu;
// `_Token sources: a, b_` / `_Libraries: a, b_` — a line of its own, English-stable like the glossary's _Avoid:_; the value runs
// to the line's end (a path may hold an underscore or a blank), its closing "_" dropped. (1.38) `_UI checks off: <rule-id>
// (<reason>), …_` — the UI checks the project switches off (dsChecksOff).
const RE_DS_MARKER = /^[ \t]*_(Token sources|Libraries|UI checks off):[ \t]*(.*)$/gim;
const DS_MARKER_LINES = 100; // marker lines read (a registry has two)…
const DS_MARKER_ENTRIES = 50; // …and the entries kept of each kind
// (1.38) A `_UI checks off:_` line's entries (dsEntries: cut at `,` / `;` outside parentheses) into `out`: `<id> (<reason>)` →
// { id (folded to lower case), reason (what the outer parentheses hold, commas too, trimmed, cut at DS_CELL_MAX — "" when
// none or empty) }; an entry of another shape → { entry (as written, cut) }; past DS_MARKER_ENTRIES entries ONE more →
// { entry, past: true, read } and no further one. This file names no rule id: engine/ui-checks.js uiOff validates them.
// (1.39, UP-7) the id bare or in ONE balanced code span — `` `img-no-alt` (decorative) ``, as the docs write ids; a lone or a
// doubled backtick is another shape
const RE_DS_OFF_ENTRY = /^(?:`([a-z]+(?:-[a-z]+)*)`|([a-z]+(?:-[a-z]+)*))\s*(?:\((.*)\))?$/i;
function dsChecksOff(value, out) {
  for (const w0 of dsEntries(value)) {
    const w = w0.trim();
    if (!w || out.some((e) => e.past)) continue;
    if (out.length >= DS_MARKER_ENTRIES) { out.push({ entry: w.slice(0, DS_CELL_MAX), past: true, read: DS_MARKER_ENTRIES }); continue; }
    const e = RE_DS_OFF_ENTRY.exec(w);
    out.push(e ? { id: (e[1] || e[2]).toLowerCase(), reason: (e[3] || "").trim().slice(0, DS_CELL_MAX) } : { entry: w.slice(0, DS_CELL_MAX) });
  }
}
// A LIBRARY entry that names nothing, by its FIRST word (EN / PT / ES): "none", "none yet", "nenhuma ainda", "sin
// bibliotecas", "n/a (custom only)", "TBD" — a nicety for what the brief and the report show, never what the check stands on
// (no word list is complete: "por definir", "custom only" — designSystemCheck stands on `packaged`: a declared library that
// IS one, dsPackaged). A token source is a path: one with a `/` or a `.` names nothing only when it IS such a word (`todo.css`, `No Name/tokens.css`
// are files).
const RE_DS_NONE = /^(?:none|no|not|n\/a|na|nil|nothing|tbd|todo|nenhum[a]?|nada|sem|ningun[oa]?|ningún|sin)(?=$|[\s(,:!])/iu;
const RE_DS_NONE_WHOLE = /^(?:none|n\/a|na|nil|nothing|tbd|todo|nenhum[a]?|nada|ningun[oa]?|ningún)$/iu;
// `_From: <feature>_` in a component's row: the feature whose finish added the row (a slug — spec_finish writes it, a rename
// follows it). That feature's own `New` row for the component stays New: its design says what it built.
const RE_DS_FROM = /_From:[ \t]*([a-z0-9][a-z0-9-]*)_/i;
// 1.37 `_Deprecated: use X_` in a component's row (English-stable, any case, like `_From:_`): the team retires the component and
// names what replaces it. An `_…_` emphasis whose first word is Deprecated and whose first non-blank character after the word is
// no letter or digit (1.37.0 review 1: `:`, `—`, `.`, `,`, `(`; review 2: a word after it makes a note — `_deprecated props
// removed_`, `_Deprecated in favour of X_` —, and `-`, `/` or `.` before a letter or digit joins it into a longer name, as the
// name reader joins one: `_deprecated-flag_`, a path `_deprecated/Table.tsx`), in any cell after the name — `_Deprecated_` alone,
// `_Deprecated: <text>_`, the label alone italic (`_Deprecated:_ <text>`: the emphasis holds no word after the label, the text
// runs to the cell's end) or never closed (to the cell's end). It starts the cell or follows a blank, `(` or `*` (never
// `snake_deprecated_flag`; `_deprecated_flag` and `_deprecatedness` are other words); its closing `_` is one the cell's end, a
// blank or one of `.,;:)*` follows (`use Data_Grid now` keeps its `_`). Found in the cell AS WRITTEN by one case-insensitive
// regex (review 1: an index found in its toLowerCase() was read in the cell, and every `İ` before the marker shifted it).
// Linear: each `_` looked at once, each blank run after the word once; the first marker of the row counts. → null | { cell (its
// index), text (what follows the word, as written; "" when it holds no letter or digit), cut (the cell without it) }
const RE_DS_DEPRECATED = /(?<![^\s(*])_deprecated(?!\s*[\p{L}\p{N}])(?![-/.][\p{L}\p{N}])/giu;
const RE_DS_WORD = /[\p{L}\p{N}]/u;
const DS_DEPRECATED_SHOWN = 120; // the marker's text the notes show (a replacement is looked for in all of it)…
const DS_DEPRECATED_WORDS = 20; // …among its first 20 words
const dsMarkEnd = (c, k) => k >= c.length || /[\s.,;:)*]/.test(c[k]);
function dsDeprecated(cells) {
  for (let n = 0; n < cells.length; n++) {
    const c = cells[n];
    for (const m of c.matchAll(RE_DS_DEPRECATED)) {
      const i = m.index, j = i + m[0].length;
      let text = "", end = j + 1;
      if (c[j] === "_") { if (!dsMarkEnd(c, j + 1)) continue; } // `_Deprecated_` alone — `_deprecated_flag` is another word
      else {
        let k = c.indexOf("_", j + 1);
        while (k >= 0 && !dsMarkEnd(c, k + 1)) k = c.indexOf("_", k + 1);
        end = k < 0 ? c.length : k + 1;
        text = c.slice(j, k < 0 ? c.length : k);
        if (!RE_DS_WORD.test(text)) { text += c.slice(end); end = c.length; } // the label alone italic: `_Deprecated._ Use X`
        if (!RE_DS_WORD.test(text)) text = "";
      }
      return { cell: n, text, cut: c.slice(0, i) + " " + c.slice(end) };
    }
  }
  return null;
}
// The marker as the notes show it, FIRST and as one text: its first DS_DEPRECATED_SHOWN characters, closed
const dsDeprecatedShown = (dep) => "_Deprecated" + dep.text.slice(0, DS_DEPRECATED_SHOWN).trimEnd() + "_";
// The first name a text gives that `pred(key, as written)` takes — at each of its first `max` words, that word and the next one
// together first when only blanks part them (`Data Grid` is DataGrid; review 1: never across `Card. Header`), then the word
// alone — as written there: { key, text } | null. A word is a hyphenated / slashed / dotted / snake name WHOLE (`data-grid`,
// `Data_Grid`): never a fragment of one (review 1: `@mui/x-data-grid-pro` named DataGrid). The text is read in NFC (review 2:
// an accent written as a combining mark split `Diálogo` in two words). Linear.
const RE_DS_NAME_WORD = /[\p{L}\p{N}]+(?:[-/._][\p{L}\p{N}]+)*/gu;
function dsNameIn(text0, max, pred) {
  const text = String(text0).normalize("NFC"), words = [];
  for (const m of text.matchAll(RE_DS_NAME_WORD)) if (words.push(m) >= max) break;
  for (let i = 0; i < words.length; i++) {
    const a = words[i], b = words[i + 1], pair = b && text.slice(a.index, b.index + b[0].length);
    if (b && !text.slice(a.index + a[0].length, b.index).trim() && pred(dsKey(pair), pair)) return { key: dsKey(pair), text: pair };
    if (pred(dsKey(a[0]), a[0])) return { key: dsKey(a[0]), text: a[0] };
  }
  return null;
}
const DS_PIPE = String.fromCharCode(92) + "|"; // a `|` as a table cell holds it, escaped
// A cell's own text: its code span, emphasis and JSX brackets dropped (`<Button />`, **Button**), trimmed, bounded — bounded
// BEFORE the replaces: a trailing-run replace is quadratic on a cell of 80,000 `>`.
const dsCell = (c) => String(c == null ? "" : c).slice(0, DS_CELL_MAX * 2).trim().replace(/^[`*<\s]+/, "").replace(/[`*>\s/]+$/, "")
  .replace(/^_+(?=[\p{L}\p{N}])|(?<=[\p{L}\p{N}])_+$/gu, "").slice(0, DS_CELL_MAX);
// A name as it is compared: letters and digits only, lower-cased, accents folded — DatePicker = date-picker = `Date Picker`,
// Botão = botao.
const dsKey = (s) => String(s).normalize("NFD").replace(/\p{M}+/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
// A cell that still holds a scaffold slot or says nothing: "[component]", "TBD", "—".
const dsSlot = (c0) => { const c = String(c0 == null ? "" : c0).slice(0, DS_CELL_MAX * 2); return !/[\p{L}\p{N}]/u.test(c) || /^\[[^\]]*\]$/.test(c.trim()) || genericUnit(c); };
// …and a NAME cell that does: a word that only says "pending" IS a name — a component called Pending (review 8: its seeded
// row never read back, and a design reusing it was refused).
const dsNameSlot = (c0) => { const c = String(c0 == null ? "" : c0).slice(0, DS_CELL_MAX * 2); return !/[\p{L}\p{N}]/u.test(c) || /^\[[^\]]*\]$/.test(c.trim()) || isGenericSlot(dsCell(c)); };
// The tables of a markdown text (comments and fenced code aside) → [{ header: [cells], rows: [[cells]] }]. A table is a line
// starting with "|" followed by a separator row; its rows run to the first line that doesn't start with "|". Linear.
function mdTables(text) {
  const tables = [];
  let cur = null, prev = null;
  for (const l of stripFencedCode(stripHtmlComments(text || "")).split(/\r?\n/)) {
    if (!/^\s*\|/.test(l)) { cur = null; prev = null; continue; }
    const sep = /^[\s|:-]+$/.test(l) && l.includes("-");
    if (cur) { if (!sep) cur.rows.push(tableCells(l)); continue; }
    if (sep && prev != null) { cur = { header: tableCells(prev), rows: [] }; tables.push(cur); prev = null; } else prev = sep ? null : l;
  }
  return tables;
}
// → null (no registry file) | { file, components: [{ name, key, path, variants, notes, from? }], keys (a Set: EVERY component
// name the file lists, past the cap too — what "is it listed?" asks), origins (a Map: name → the feature of its `_From:_`, past
// the cap too), tokenNames (a Set: every token name, lower-cased, past the cap too), tokens: [{ name, value, use }], sources,
// libraries, packaged (it lists no component and declares a library that IS one — dsPackaged), total: { components, tokens }
// (the rows the file holds), truncated, deprecated (1.37, a Map: the key of each name marked `_Deprecated:_` → its replacement as
// the marker writes it, "" when it names no other listed component that is not deprecated itself — the names read in full only:
// 1.37.0 review 1, doctor and the brief read the same rows), checksOff (1.38, `_UI checks off:_`'s entries — dsChecksOff) }. A
// row whose name is a slot ("[Button]"), blank or generic is none;
// a name listed twice counts once (the first row) — but deprecated is a property of the NAME: a later row of it carrying the
// marker marks it (review 1), its text read from that row. Every component / token table of the file is read (finish appends a
// table when the file doesn't end in one that can take its rows). `from`: the row's `_From: <feature>_` (left out of `notes`);
// the `_Deprecated:_` marker is cut out of whichever cell holds it and shown FIRST in `notes`, whole. 1.38: `tokenValues` (a Map:
// every token row's value by its lower-cased name, past the cap too) and `units` (the units table — dsUnitsTable — or null).
function designSystemRegistry(root) {
  const file = path.join(root, "steering", DESIGN_SYSTEM_FILE);
  const raw = readIfExists(file);
  if (raw == null) return null;
  const body = steeringFrontMatter(raw).body;
  const components = [], tokens = [], keys = new Set(), origins = new Map(), seenT = new Set(), deprecated = new Map(), entries = new Map();
  const total = { components: 0, tokens: 0 };
  const tokenValues = new Map(); // (1.38) every token row's value by its lower-cased name, past the cap too — drift compares them all
  let units = null;
  for (const t of mdTables(body)) {
    const head = dsCell(t.header[0] || "");
    const isC = RE_DS_COMPONENT_HEAD.test(head), isT = !isC && RE_DS_TOKEN_HEAD.test(head);
    if (!isC && !isT) {
      if (RE_DS_PROPERTY_HEAD.test(head)) units = dsUnitsTable(t, units);
      continue;
    }
    const col = (re, fallback) => { const i = t.header.findIndex((h, k) => k > 0 && re.test(dsCell(h))); return i > 0 ? i : fallback; };
    const cols = isC ? { a: col(RE_DS_COL.path, 1), b: col(RE_DS_COL.variants, 2) } : { a: col(RE_DS_COL.value, 1), b: col(RE_DS_COL.use, 2) };
    for (const r of t.rows) {
      const name = dsCell(r[0] || "");
      if (!name || dsNameSlot(r[0] || "")) continue;
      const cell = (i) => (r[i] != null && !dsSlot(r[i]) ? dsCell(r[i]) : "");
      if (isC) {
        const key = dsKey(name);
        if (!key) continue;
        const own = r.slice(1).map((x) => String(x == null ? "" : x).slice(0, DS_CELL_MAX * 2));
        if (keys.has(key)) {
          // (review 1: a later row of a name read in full marks it when no row did yet — its entry's notes show the marker first)
          const e = !deprecated.has(key) && entries.get(key), dep = e && dsDeprecated(own);
          if (dep) { deprecated.set(key, dep.text); e.notes = [dsDeprecatedShown(dep), e.notes].filter(Boolean).join(" · ").slice(0, DS_CELL_MAX); }
          continue;
        }
        keys.add(key);
        total.components++;
        const from = RE_DS_FROM.exec(own.join(" | "));
        if (from) origins.set(key, from[1].toLowerCase()); // past the cap too: finish appends at the END of a long registry
        if (components.length >= DS_MAX_COMPONENTS) continue;
        // (1.37: cut out of its cell, the path's too; review 1: on the rows read in full only — what the brief quotes)
        const dep = dsDeprecated(own);
        if (dep) { deprecated.set(key, dep.text); own[dep.cell] = dep.cut; }
        const rest = own.filter((x, i) => i + 1 !== cols.a && i + 1 !== cols.b).map((x) => x.replace(RE_DS_FROM, " ")).filter((x) => !dsSlot(x)).map(dsCell);
        // (the marker first, as ONE text the brief quotes whole: dsCell would drop its closing `_`, and the notes' bound its end)
        if (dep) rest.unshift(dsDeprecatedShown(dep));
        const ownCell = (i) => (dsSlot(own[i - 1]) ? "" : dsCell(own[i - 1]));
        const entry = Object.assign({ name, key, path: ownCell(cols.a), variants: ownCell(cols.b), notes: rest.join(" · ").slice(0, DS_CELL_MAX) }, from ? { from: from[1].toLowerCase() } : {});
        components.push(entry);
        entries.set(key, entry);
      } else {
        // (a `|` the report's pasted row escaped is the name's own again — else that row never read as listed)
        const token = name.split(DS_PIPE).join("|");
        const key = token.toLowerCase();
        if (seenT.has(key)) continue;
        seenT.add(key);
        total.tokens++;
        tokenValues.set(key, cell(cols.a));
        if (tokens.length < DS_MAX_TOKENS) tokens.push({ name: token, value: cell(cols.a), use: cell(cols.b) });
      }
    }
  }
  // (a deprecated row's replacement: the first component the file lists that its marker's text names and that is not deprecated
  // itself — review 1: `use Popup` when Popup is retired too names none, the next one named is — once every name is known)
  for (const [key, text] of deprecated) deprecated.set(key, (dsNameIn(text, DS_DEPRECATED_WORDS, (k) => keys.has(k) && !deprecated.has(k)) || { text: "" }).text);
  const lists = { "token sources": [], libraries: [] }, checksOff = [];
  const weak = new Set(); // the libraries' WEAK aliases, lower-cased (dsAlias): cited only in a row's parenthesis
  let deps = null; // the project's package.json dependencies — read once, and only when a marker asks
  const dependencies = () => deps || (deps = projectDependencies(path.dirname(root)));
  let markers = 0;
  for (const m of stripFencedCode(stripHtmlComments(body)).matchAll(RE_DS_MARKER)) {
    if (++markers > DS_MARKER_LINES) break;
    const into = lists[m[1].toLowerCase()], library = into === lists.libraries;
    // (the value's own emphasis dropped: `_Libraries: a_` closes after it; `_Libraries:_ a` — the label alone italic — before:
    // a BLANK follows that `_`, where `_sass/_variables.scss` is a path — review 5, the seed's own line was misread)
    const value = m[2].slice(0, 4000).trim().replace(/^_[ \t]+/, "").replace(/_$/, "").trim();
    if (/^\[.*\]$/.test(value)) continue; // the stub's slot, never filled in
    if (!into) { dsChecksOff(value, checksOff); continue; } // (1.38: `_UI checks off:_`)
    const add = (w) => { if (w && w.length <= DS_CELL_MAX && !into.includes(w) && into.length < DS_MARKER_ENTRIES) into.push(w); };
    for (const w0 of dsEntries(value)) {
      if (into.length >= DS_MARKER_ENTRIES) break;
      if (w0.length > DS_CELL_MAX * 2) continue; // no name, no path
      let w = stripEnds(w0.trim(), unitIn("`'\""), unitIn("`'\".")).trim(); // linear: never a /^[`'"]+|[`'".]+$/g replace
      // a library's markdown link is its text — unwrapped BEFORE the note is read: `[Material UI (MUI)](https://mui.com)`,
      // `[MUI](https://mui.com) (@mui/material)`
      if (library) w = stripEnds(w.replace(RE_DS_LINK, "$1").trim(), unitIn("`'\""), unitIn("`'\".")).trim();
      // a parenthesis that ENDS an entry is a note — `@mui/material (v6)`, `src/styles/colors.scss (generated from Figma)` —,
      // never one inside a path (`src/styles (legacy)/tokens.css`)
      let note = "";
      const at = w.endsWith(")") ? w.lastIndexOf(" (") : -1;
      if (at > 0) { note = w.slice(at + 2, -1).trim(); w = w.slice(0, at).trim(); }
      // (a library's note is read as its entry is: the part before a comma, no version written as one — `(MUI, v6)`,
      // `(@mui/material@6)` — nor a bare number, which a note has no use for: `Ant Design (antd 5)`, `Material UI (MUI 6)`)
      if (library && note) note = dsUnversioned(note.split(",")[0].trim()).replace(RE_DS_BARE_VERSION, "").trim();
      // …and a library is named without a version WRITTEN as one (`antd v5`, `antd@5`: they named no package, and the gate
      // of a library-only registry was off — review 7). Never a bare number: `Material 3` is a name (review 8)
      if (library) w = dsUnversioned(w);
      if (!w || w === "-" || w === "—" || (library || !/[/.]/.test(w) ? RE_DS_NONE : RE_DS_NONE_WHOLE).test(w)) continue;
      add(w); // a library as the designs will cite it — a package (`@mui/material`) or its name (`Material UI`)
      // (an entry written on its own names its library SURELY, whatever a note or a shorter name said before: `Carbon 11, Carbon`)
      if (library) weak.delete(w.toLowerCase());
      // …and a name that ends in a bare number is cited without it too — SURELY when the shorter name is one a row would
      // write anywhere (dsNamed: an acronym, two words or more, a package of the project — `antd` of `antd 5`, `Ant Design`,
      // `MUI`), only where a row cites for one plain word no package backs: `Material` of `Material 3` must not make
      // "Material Picker" the library's (review 8) — and review 9: weak for ALL of them, `Reuse | antd Table` was refused
      const bare = library ? w.replace(RE_DS_BARE_VERSION, "").trim() : w;
      if (bare && bare !== w) {
        // (a name has ONE strength, whatever its case and its place on the line — the strongest any writing of it earned:
        // `vuetify, Vuetify 3` keeps the entry sure, `Lightning Design System (SLDS), SLDS 2` makes the acronym sure;
        // review 11: compared with its case, the derived name weakened the entry written before it)
        const low = bare.toLowerCase(), sure = dsNamed(bare, dependencies);
        if (into.some((x) => x.toLowerCase() === low)) { if (sure) weak.delete(low); }
        else { add(bare); if (into.includes(bare) && !sure) weak.add(low); }
      }
      // …and a library's note that is a package or an acronym names it too — surely or only where a row cites one (dsAlias)
      const alias = library && note ? dsAlias(w, note, dependencies) : null;
      if (alias) {
        // (a name the registry holds already: named SURELY here, it is weak no more — `Bootstrap 5 (Bootstrap)`, what its
        // author wrote; named weakly, it stays what it was — `react, Headless UI (react)`)
        const had = into.some((x) => x.toLowerCase() === note.toLowerCase());
        if (!had) add(note);
        if (alias === "strong") weak.delete(note.toLowerCase());
        else if (!had && into.includes(note)) weak.add(note.toLowerCase());
      }
    }
  }
  // Does a registry with no component row build on a library that IS one — see dsPackaged (asked only then)
  // (never through a WEAK alias: it may not cite outside a parenthesis, so it cannot be what switches the gate on —
  // review 9: `Design System (acme-ui)` with no row refused `Reuse | acme-ui Button`)
  const packaged = !keys.size && lists.libraries.length > 0 && dsPackaged(lists.libraries.filter((l) => !weak.has(l.toLowerCase())), dependencies);
  return { file, components, keys, origins, tokens, tokenNames: seenT, sources: lists["token sources"], libraries: lists.libraries, weakLibraries: weak,
    packaged, total, truncated: total.components > components.length || total.tokens > tokens.length, deprecated, tokenValues, units,
    checksOff }; // (1.38: `_UI checks off:_` — dsChecksOff's entries)
}
// (1.38) A table whose first header cell names properties, into the registry's units table → `into` (or null: no units column,
// or no cell of it holds a CSS unit — not a units table) { rows: [{ props (`margin-*`, `font-size`), units }], unread (the first
// cell of each row read with no CSS unit or no property), past (rows past DS_UNIT_ROWS: counted, not read) }. Several tables
// add up.
function dsUnitsTable(t, into) {
  // (the 1.38 header first — every 1.38 table reads the same —, else the word's; none: -1 — no row reads a unit, no table)
  const col = (re) => t.header.findIndex((h, k) => k > 0 && re.test(dsCell(h)));
  let at = col(RE_DS_COL.units);
  if (at < 0) at = col(RE_DS_UNITS_WORD);
  const rows = [], unread = [];
  for (const r of t.rows) {
    if (dsSlot(r[0] || "")) continue;
    const props = dsUnitWords(r[0]).filter((w) => RE_DS_UNIT_PROP.test(w));
    const units = [...new Set(dsUnitWords(r[at]).filter((w) => CSS_UNITS.has(w)))];
    if (props.length && units.length) rows.push({ props, units }); else unread.push(dsCell(r[0]));
  }
  if (!rows.length) return into;
  const u = into || { rows: [], unread: [], past: 0 };
  for (const r of rows) if (u.rows.length + u.unread.length < DS_UNIT_ROWS) u.rows.push(r); else u.past++;
  for (const n of unread) if (u.rows.length + u.unread.length < DS_UNIT_ROWS) u.unread.push(n); else u.past++;
  return u;
}
// A text outside its parentheses, nested ones too (an unclosed one hides what follows it; a `)` nothing opened stays) —
// and what its CLOSED parentheses and square brackets hold, nested ones with them (an unclosed one holds nothing:
// `Button (SLDS` cites no library).
function dsOutside(s) {
  let out = "", depth = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "(") { if (depth++ === 0) out += " "; } else if (c === ")" && depth > 0) depth--; else if (depth === 0) out += c;
  }
  return out;
}
function dsInside(s) {
  let out = "", held = "", depth = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "(" || c === "[") { if (depth++ > 0) held += c; }
    else if ((c === ")" || c === "]") && depth > 0) { if (--depth > 0) held += c; else { out += " " + held; held = ""; } }
    else if (depth > 0) held += c;
  }
  return out;
}
// A usage cell's components: cut at `,` `;` `·` OUTSIDE parentheses — `TextField (@mui/material, outlined)` is one —, and
// from the part a `(` is never closed in, at EVERY one: an unclosed parenthesis must not swallow the components after it
// (review 10: `Card ( ; Buton` passed) nor tear the entries that closed before it (review 11: asked of the whole cell,
// `TextField (@mui/material, outlined), Card :)` was refused as "outlined)"). A `)` nothing opened counts for nothing.
const dsSeparates = (c) => c === "," || c === ";" || c === "·";
function dsCellParts(text) {
  const out = [];
  let start = 0, depth = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === "(") depth++;
    else if (c === ")") { if (depth > 0) depth--; } else if (depth === 0 && dsSeparates(c)) { out.push(text.slice(start, i)); start = i + 1; }
  }
  if (depth > 0) for (let i = start; i < text.length; i++) if (dsSeparates(text[i])) { out.push(text.slice(start, i)); start = i + 1; }
  out.push(text.slice(start));
  return out;
}
// A marker line's entries: cut at `,` / `;` outside parentheses (`@mui/material (Material UI, v6)` is one). Linear.
function dsEntries(value) {
  const out = [];
  let start = 0, depth = 0;
  for (let i = 0; i <= value.length; i++) {
    const ch = i < value.length ? value[i] : ",";
    if (ch === "(") depth++;
    else if (ch === ")") depth = Math.max(0, depth - 1);
    else if ((ch === "," || ch === ";") && (depth === 0 || i === value.length)) { out.push(value.slice(start, i)); start = i + 1; }
  }
  return out;
}
// Is one of the declared libraries a real one — a dependency of the project's package.json, or a scoped package by its very
// name (`@mui/material`)? THE property the empty-registry rule stands on. A `_Libraries:_` line is free text: "not yet",
// "por definir", "custom components only" declare nothing, in any words — a word list never held them all (review 4: one
// that slipped through turned an empty registry's warning into a size m refusal), and "does the design cite it" switched
// the gate off for a registry that is library-only on purpose (review 5: `Reuse | Buton` approved).
const RE_DS_SCOPED = /^@[a-z0-9][\w.-]*\/[a-z0-9][\w.-]*$/i;
const RE_DS_SCOPE = /^@[a-z0-9][\w.-]*$/i; // a scope alone — what the seed writes for a family of packages: `@radix-ui`
const RE_DS_ACRONYM = /^[A-Z][A-Z0-9]{1,5}$/; // MUI, SLDS, M3, UI5
const RE_DS_LINK = /^\[([^\]]+)\]\([^)\s]*\)/;
const RE_DS_VERSION = /(?:[ \t]+(?:v|[\^~]|[<>]=?[ \t]*)\d[\w.+]*|@[\^~]?\d[\w.+]*)$/i; // v5 · ^5.21 · ~5 · >= 5 · @5
const RE_DS_BARE_VERSION = /[ \t]+\d[\w.+]*$/; // 5 · 5.3 · 5+
const RE_DS_OR = /[ \t]*\|\|$/;
// A library's name without its version WRITTEN as one — a range of several parts too: `antd >=5 <6`, `antd ^5 || ^6`
// (review 11: the last part alone was dropped, and "antd >=5" was a library no row can cite). Bounded: four parts.
function dsUnversioned(s) {
  for (let i = 0; i < 4; i++) {
    const t = s.replace(RE_DS_VERSION, "").replace(RE_DS_OR, "").trim();
    if (t === s) break;
    s = t;
  }
  return s;
}
function dsPackaged(libraries, dependencies) {
  if (libraries.some((l) => RE_DS_SCOPED.test(l))) return true;
  const names = dependencies();
  return libraries.some((l) => { const n = l.toLowerCase(); return names.has(n) || (RE_DS_SCOPE.test(n) && [...names].some((d) => d.startsWith(n + "/"))); });
}
// Is a library's shorter name — its entry without a bare number — one a row would write ANYWHERE in its cell? An acronym,
// two words or more, a scoped package, or a package of the project: a dependency of that name, or one under a SCOPE that
// begins with it (`Carbon` of `@carbon/react`, `Fluent` of `@fluentui/react-components`), or the library's OWN package by
// its name — the word joined to what says "the UI package of it": a framework's name, `ui`, `components` (`Flowbite` of
// `flowbite-react`, `Bootstrap` of `react-bootstrap`, `Prime` of `primevue`, `Evergreen` of `evergreen-ui`, `Carbon` of
// `carbon-components-svelte`). One plain word no package backs is not — nor a framework's name or its stem (`React 19`:
// "React Select" is no component of it; `Tailwind` of tailwindcss, `Solid` of solid-js), nor a word another package
// merely begins with (`base64-js` backs no `Base`, `material-icons` no `Material` — review 10: any package that began
// with the word did; review 11: "the name joined to ONE framework's" then lost `carbon-components-svelte`). The
// project's manifests answer (projectDependencies: the root package.json and its workspace packages', 1.35.1); where
// none holds the package the name stays weak — the docs say to write it on its own.
function dsNamed(name, dependencies) {
  if (RE_DS_ACRONYM.test(name) || /\s/.test(name) || RE_DS_SCOPED.test(name)) return true;
  const n = name.toLowerCase();
  const long = n.length >= 4;
  if ([...DS_FRAMEWORKS].some((f) => f.startsWith(n))) return false; // a framework's name, or its stem
  for (const d of dependencies()) {
    if (d === n || (long && d.startsWith("@" + n))) return true;
    if (!long || d.length <= n.length || !(d.startsWith(n) || d.endsWith(n))) continue;
    const rest = (d.startsWith(n) ? d.slice(n.length) : d.slice(0, -n.length)).replace(/^-|-$/, "");
    if (DS_FRAMEWORKS.has(rest) || rest.split("-").every((t) => DS_FRAMEWORKS.has(t) || DS_UI_WORDS.has(t))) return true;
  }
  return false;
}
const DS_UI_WORDS = new Set(["ui", "components"]); // what a package's name adds to a library's to say "its UI package"
// Does a library entry's note name the library too — and how surely?
//   "strong" — wherever a usage row names it: a SCOPED package (`(@acme/ui)` is never a remark, whatever the entry is
//              called — review 8: asked to be "derived from the entry", `Design System (@acme/ui)` named nothing), a scope
//              a dependency lives under, the entry's acronym — 2 – 6 capitals or digits that are its letters, in order,
//              from the first (`Material UI (MUI)`) —, a short name made of the entry's own words (`Radix UI (Radix)`: its
//              author wrote it) and a dependency of the project (`Design System (acme-ui)`);
//   "weak"   — any other acronym (`Lightning Design System (SLDS)` — and `antd (PRO)`, which no shape tells apart) and a
//              FRAMEWORK's name, a dependency or a word of the entry alike (`Headless UI (react)`, `React Aria (react)`:
//              "React Select" is no component of either — review 10: asked of dependencies only). It names the library
//              only where a row CITES one (dsCited): `Button (SLDS)` — never `Pro Table`, `React Select`;
//   null     — a remark: `antd (deprecated)`, a version (review 6: any one word made "deprecated" a library).
function dsAlias(entry, note, dependencies) {
  if (RE_DS_SCOPED.test(note)) return "strong";
  // (a scope alone when the project has a package under it — `(@radix-ui)`, never `(@jane)`; a version is a remark: `(V5)`)
  if (RE_DS_SCOPE.test(note)) return [...dependencies()].some((d) => d.startsWith(note.toLowerCase() + "/")) ? "strong" : null;
  if (/^v?\d/i.test(note) || !/[a-z]/i.test(note)) return null; // (a version, a range — `antd 5 (>= 5)`: no name at all)
  if (RE_DS_ACRONYM.test(note)) {
    const letters = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");
    const name = letters(entry), n = letters(note);
    let j = 0;
    for (let i = 0; i < name.length && j < n.length; i++) if (name[i] === n[j]) j++;
    // (a framework's name in capitals is a framework's: `React 19 (REACT)` — review 11)
    return n[0] === name[0] && j === n.length && !DS_FRAMEWORKS.has(note.toLowerCase()) ? "strong" : "weak";
  }
  const own = entry.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean), said = note.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  if (!dependencies().has(note.toLowerCase()) && !(said.length > 0 && said.every((w) => own.includes(w)))) return null;
  return DS_FRAMEWORKS.has(note.toLowerCase()) ? "weak" : "strong";
}
const DS_FRAMEWORKS = new Set(["react", "react-dom", "react-native", "preact", "vue", "svelte", "solid-js", "lit", "angular", "next", "nuxt", "astro", "remix", "qwik",
  "ember-source", "alpinejs", "jquery", "tailwindcss", "typescript"]);
// The dependency names of ONE folder's package.json (dependencies, devDependencies, peerDependencies), lower-cased → a Set
// (empty: none readable). Read as the scan reads a root manifest: a regular file, or a link that stays inside the project
// (never `package.json -> ~/.npmrc`); its first DS_PACKAGE_CHARS characters (a manifest is never longer — a 32 MB one cost
// 2 s on every registry read); a BOM dropped.
const DS_PACKAGE_CHARS = 256 * 1024;
// → a JSON file of the project, parsed (null: none readable, or no object). realRoot: the project's real path.
function projectJson(realRoot, file) {
  const text = projectFileInside(realRoot, file) ? readFileHead(file, DS_PACKAGE_CHARS) : null;
  let json = null;
  try { json = text == null ? null : JSON.parse(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text); } catch { /* no readable file */ }
  return isRecord(json) ? json : null;
}
// one manifest's dependency names into `names` → the manifest (null: none readable)
function manifestInto(realRoot, file, names) {
  const pkg = projectJson(realRoot, file);
  if (pkg) for (const k of ["dependencies", "devDependencies", "peerDependencies"]) if (isRecord(pkg[k])) for (const n of Object.keys(pkg[k])) names.add(n.toLowerCase());
  return pkg;
}
function packageDependencies(folder) {
  const names = new Set();
  manifestInto(realRootOf(folder), path.join(folder, "package.json"), names);
  return names;
}
// The dependency names of the PROJECT — its root package.json and the manifests of its workspace packages: a monorepo keeps
// its UI library in `apps/web/package.json`, and the registry is the whole project's (1.35.1 — 1.35 review 10: with the
// root manifest alone, `antd 5` + `antd Table` passed in one layout and was refused in another, and the seed of a monorepo
// declared no library). The workspace folders are the ones the project DECLARES — package.json `workspaces` (npm, Yarn,
// Bun), pnpm-workspace.yaml `packages`, lerna.json `packages` (Lerna's own default, `packages/*`, when it names none),
// rush.json's `projects` (each a `projectFolder` — 1.35.2), and the `workspaces` of a workspace package itself (Yarn's
// nested worktrees, DS_WORKSPACE_NESTED deep — 1.35.2) —,
// each pattern followed folder by folder: a name, a `*` within one (`apps/*`, `packages/ui-*`), `**` (that folder and
// two levels below it), a brace list expanded first (`{apps,libs}/*` — braceExpand, 1.35.2); a path that leaves the
// project names none, and a `!negation` takes out the folders the patterns before it give (1.35.3 — negation, globMatch:
// npm's order; pnpm's negations are put last, where they narrow every pattern). A project that declares none (no
// workspace FILE at all) is looked through one level down (`frontend/` beside a Django app, `client/` + `server/`) and,
// when that level holds no package, the next (`apps/web/` — 1.35.3) — unless its root is a package of its own, with
// dependencies: an app whose `docs/` or `storybook/` site keeps another kit is not that kit's project (review 1 of
// 1.35.1: the union made the report ask for libraries the app does not use); a root that looks like a library (not
// `private`, with a `name`, `peerDependencies`, `main`, `module` or `exports`) keeps the first level and never the second. A `*`
// never matches a link, a dot folder or node_modules, a NAMED folder that is a link names nothing, and `**` does not
// look inside a folder that is a package. Bounded, and what a manifest holds never throws out of the registry's read:
// DS_WORKSPACE_PATTERNS patterns of DS_WORKSPACE_CHARS characters and DS_WORKSPACE_SEGMENTS segments at most,
// DS_WORKSPACE_DIRS folders listed (DS_WORKSPACE_ENTRIES entries each), DS_WORKSPACE_ASKED folders asked,
// DS_WORKSPACE_MANIFESTS manifests READ — a folder that is no package costs none of them (review 1: counted by folders
// named, `packages/**` spent the hundred on each package's `src/` and `dist/`). Past a bound the names read so far
// stand, and the Set says so: `cut`, with `read` — the manifests read. A declared pattern the reader does not follow
// (past a bound, a brace list it cannot expand) is cut too: the project named folders that went unread.
// DS_WORKSPACE_PATTERNS counts the patterns that hold a wildcard — what a walk costs; a folder named in full costs
// one question, and DS_WORKSPACE_EXACT of them are followed (a rush.json names every project so: 1.35.2).
const DS_WORKSPACE_PATTERNS = 50, DS_WORKSPACE_CHARS = 200, DS_WORKSPACE_SEGMENTS = 12, DS_WORKSPACE_DIRS = 200, DS_WORKSPACE_ENTRIES = 1000,
  DS_WORKSPACE_ASKED = 2000, DS_WORKSPACE_MANIFESTS = 100, DS_WORKSPACE_EXACT = 1000, DS_WORKSPACE_BRACES = 20,
  DS_WORKSPACE_NESTED = 2;
const RE_WORKSPACE_WILD = /\*/; // a pattern that is walked — never a folder named in full (a brace list of names is a few of them)
// A brace list: `{apps,libs}/*` → `apps/*`, `libs/*` — the first list of the pattern and the `}` that closes it, cut at
// the commas of its own depth, each alternative read again (a nested one: `{libs,{apps,tools}}` is three names).
// → the patterns, or null: a list of one (`{a}`, a range `{1..3}`), a brace that never closes or was never opened,
// more than DS_WORKSPACE_BRACES patterns. Each step takes one list out of every pattern it gives: linear in them.
function braceExpand(pattern) {
  const todo = [pattern], out = [];
  while (todo.length) {
    const s = todo.pop();
    const open = s.indexOf("{");
    if (open === -1) { if (s.includes("}") || out.length >= DS_WORKSPACE_BRACES) return null; out.push(s); continue; }
    const items = [];
    let depth = 0, start = open + 1, close = -1;
    for (let k = open + 1; k < s.length && close === -1; k++) {
      const c = s[k];
      if (c === "{") depth++;
      else if (c === "}") { if (depth === 0) close = k; else depth--; } else if (c === "," && depth === 0) { items.push(s.slice(start, k)); start = k + 1; }
    }
    if (close === -1) return null;
    items.push(s.slice(start, close));
    if (items.length < 2) return null;
    for (const item of items) todo.push(s.slice(0, open) + item + s.slice(close + 1));
  }
  return out;
}
// A `!negation`'s pattern (what follows the `!`) → its alternatives (a brace list expanded), each a list of segment
// matchers compiled ONCE — null for `**` (any folders, none too), a RegExp anchored on ONE name for a name with a `*` (two
// at most, as a walked one), the name itself — or null: none it can read (out of the project, too long, too many
// segments). globMatch(segs, parts): does a folder (its names) match? A dynamic program over segments × names — linear in
// both, never a RegExp over the whole path (review 2 of 1.35.3: `**` and two-`*` names in one RegExp backtracked, 13.8 s
// for one line; review 1: a matcher built for every folder, against 6,000 unbounded negations, 103 s).
const DS_WORKSPACE_NEGATIONS = 200; // the negation alternatives kept, the project's and its packages': past them, said
function negation(p0) {
  const p = p0.trim();
  if (p === "" || p.length > DS_WORKSPACE_CHARS) return null;
  const out = [];
  for (const one of (p.includes("{") || p.includes("}") ? braceExpand(p) : [p]) || []) {
    const segs = one.split(String.fromCharCode(92)).join("/").split("/").filter((x) => x !== "" && x !== ".");
    if (!segs.length || segs.includes("..") || segs.length > DS_WORKSPACE_SEGMENTS || segs.some((x) => x !== "**" && x.split("*").length > 3)) continue;
    out.push(segs.map((s) => (s === "**" ? null : s.includes("*") ? new RegExp("^" + s.split("*").map(escRe).join(".*") + "$") : s)));
  }
  return out.length ? out : null;
}
function globMatch(segs, parts) {
  let next = new Uint8Array(parts.length + 1), cur = new Uint8Array(parts.length + 1);
  next[parts.length] = 1;
  for (let i = segs.length - 1; i >= 0; i--) {
    const m = segs[i];
    for (let j = parts.length; j >= 0; j--) {
      if (m === null) cur[j] = next[j] || (j < parts.length && cur[j + 1]) ? 1 : 0;
      else cur[j] = j < parts.length && next[j + 1] && (typeof m === "string" ? m === parts[j] : m.test(parts[j])) ? 1 : 0;
    }
    [next, cur] = [cur, next];
  }
  return next[0] === 1;
}
// A JSON text with comments and trailing commas — what Rush's own reader accepts of rush.json — as plain JSON: `//` and
// `/* */` comments out, a `,` before a `}` / `]` dropped, strings kept as written, a BOM dropped. Linear.
function jsonPlain(text) {
  const BSL = String.fromCharCode(92);
  const parts = [];
  let i = text.charCodeAt(0) === 0xfeff ? 1 : 0, from = i;
  const cutAt = (to) => { parts.push(text.slice(from, i)); i = from = to; };
  while (i < text.length) {
    const c = text[i];
    if (c === "\"") { i++; while (i < text.length && text[i] !== "\"") i += text[i] === BSL ? 2 : 1; i++; continue; }
    if (c === "/" && text[i + 1] === "/") { const e = text.indexOf("\n", i); cutAt(e === -1 ? text.length : e); continue; }
    if (c === "/" && text[i + 1] === "*") { const e = text.indexOf("*/", i + 2); cutAt(e === -1 ? text.length : e + 2); continue; }
    i++;
  }
  parts.push(text.slice(from));
  const plain = parts.join("");
  const out = [];
  let j = 0, start = 0;
  while (j < plain.length) {
    const c = plain[j];
    if (c === "\"") { j++; while (j < plain.length && plain[j] !== "\"") j += plain[j] === BSL ? 2 : 1; j++; continue; }
    if (c === ",") {
      let k = j + 1;
      while (k < plain.length && (plain[k] === " " || plain[k] === "\t" || plain[k] === "\n" || plain[k] === "\r")) k++;
      if (plain[k] === "}" || plain[k] === "]") { out.push(plain.slice(start, j)); start = j + 1; }
      j = k;
      continue;
    }
    j++;
  }
  out.push(plain.slice(start));
  return out.join("");
}
// rush.json's projects — each a folder named in full (`projectFolder`). → { folders, unread: the file is there and
// gave none it can read: no JSON even with its comments out (one cut at a manifest's read is none) }
function rushFolders(realRoot, projectRoot) {
  const file = path.join(projectRoot, "rush.json");
  const text = projectFileInside(realRoot, file) ? readFileHead(file, DS_PACKAGE_CHARS) : null;
  if (text == null) return { folders: [], unread: false, declared: false };
  let json = null;
  try { json = JSON.parse(jsonPlain(text)); } catch { /* no JSON — or one cut at a manifest's read */ }
  if (!isRecord(json)) return { folders: [], unread: true, declared: true };
  const folders = (Array.isArray(json.projects) ? json.projects : []).map((p) => (isRecord(p) ? p.projectFolder : null)); // (what is no string is no pattern: workspacePatterns)
  return { folders, unread: false, declared: true };
}
// the patterns a manifest's `workspaces` holds: an array, or Yarn's `{ packages }`
const manifestWorkspaces = (pkg) => { const w = isRecord(pkg.workspaces) ? pkg.workspaces.packages : pkg.workspaces; return Array.isArray(w) ? w.filter((p) => typeof p === "string") : []; };
// pnpm-workspace.yaml's `packages` — the key at the margin, quoted or not: a block list (`  - "apps/*"`) or a flow one
// (`packages: [apps/*, packages/*]`, on its line or over the next ones, to the `]` that ends a line). EVERY item of
// the list: the caller counts them against its bounds, and says when it drops one (review 1 of 1.35.2: read to its 500th
// line, a longer list of folders named in full was cut without a word).
// A BOM dropped; no YAML parser.
const RE_PNPM_KEY = /^(["']?)packages\1[ \t]*:/;
function pnpmPackages(text) {
  const out = [];
  const bare = (s) => { const c = s.search(/\s#/); return (c === -1 ? s : s.slice(0, c)).trim(); }; // a line without its comment
  const item = (s) => stripEnds(s.trim(), unitIn("'\""), unitIn("'\"")).trim();
  const lines = (text.charCodeAt(0) === 0xfeff ? text.slice(1) : text).split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const key = RE_PNPM_KEY.exec(lines[i]);
    if (!key) continue;
    let rest = bare(lines[i].slice(key[0].length));
    if (rest.startsWith("[")) {
      // (to the `]` that ENDS the list — the last character of its line: a name may hold one, `'apps/[w]eb'`)
      const more = [];
      for (let j = i + 1; !(more.length ? more[more.length - 1] : rest).endsWith("]") && j < lines.length; j++) { const l = lines[j].trim(); if (l[0] !== "#" && bare(l) !== "") more.push(bare(l)); }
      rest += more.join("");
      return rest.endsWith("]") ? rest.slice(1, -1).split(",").map(item).filter(Boolean) : out;
    }
    for (let j = i + 1; j < lines.length; j++) {
      const l = lines[j].trim();
      if (l === "" || l[0] === "#") continue;
      if (l[0] !== "-") break;
      const v = item(bare(l.slice(1)));
      if (v) out.push(v);
    }
    return out;
  }
  return out;
}
// → { patterns: the ones the project declares — the first DS_WORKSPACE_PATTERNS that hold a wildcard, the first
//   DS_WORKSPACE_EXACT folders named in full —, more: it declares more, or a rush.json it cannot read: not followed }
function workspacePatterns(realRoot, projectRoot, pkg) {
  const patterns = [];
  let more = false, wild = 0, exact = 0;
  const take = (list) => {
    if (Array.isArray(list)) for (const p of list) {
      if (typeof p !== "string") continue;
      const walked = RE_WORKSPACE_WILD.test(p);
      if (walked ? wild < DS_WORKSPACE_PATTERNS : exact < DS_WORKSPACE_EXACT) { patterns.push(p); if (walked) wild++; else exact++; } else more = true;
    }
  };
  if (pkg) take(manifestWorkspaces(pkg));
  const pnpm = path.join(projectRoot, "pnpm-workspace.yaml");
  const yaml = projectFileInside(realRoot, pnpm) ? readFileHead(pnpm, DS_PACKAGE_CHARS) : null;
  // (pnpm reads a negation whatever its place — npm reads a list in order: pnpm's are put LAST, where they narrow every
  // pattern before them — review 2 of 1.35.3)
  const pnpmList = yaml == null ? [] : pnpmPackages(yaml);
  take(pnpmList.filter((p) => typeof p !== "string" || p.trim()[0] !== "!"));
  const rush = rushFolders(realRoot, projectRoot);
  take(rush.folders);
  if (rush.unread) more = true;
  // (lerna.json's `packages` — or Lerna's own default, `packages/*`, when nothing at all declares a workspace: beside
  // declared ones it would read a folder the project did not declare — review 2 of 1.35.1)
  const lerna = projectJson(realRoot, path.join(projectRoot, "lerna.json"));
  // (pnpm's negations are a declaration too: with them, Lerna's default is not taken — review 3 of 1.35.3)
  const pnpmNegations = pnpmList.filter((p) => typeof p === "string" && p.trim()[0] === "!");
  if (lerna) take(Array.isArray(lerna.packages) ? lerna.packages : patterns.length || pnpmNegations.length ? [] : ["packages/*"]);
  take(pnpmNegations);
  // (declares: a workspace file is there, whatever it names — a project that has one is never looked through as one with none)
  const declares = (pkg != null && pkg.workspaces != null) || yaml != null || rush.declared || lerna != null;
  return { patterns, more, declares };
}
// Follows the patterns folder by folder and gives each folder they name (relative, `/`-separated, once) to
// `visit(rel)` — false stops the walk. → was a declared pattern, or a folder of one, left unread by a bound?
function workspaceDirs(projectRoot, patterns, visit) {
  const given = new Set(), lists = new Map(); // (a folder is listed once, however many patterns go through it)
  let listed = 0, asked = 0, cut = false, stop = false;
  const ask = () => { if (asked >= DS_WORKSPACE_ASKED) { cut = true; return false; } asked++; return true; };
  // does a folder hold a package.json? `**` does not look INSIDE a package — its `src/`, `dist/`, `test/` are its own
  // (review 2 of 1.35.1: `packages/**/*` over 40 packages spent the folders listed on them, said "cut" of a project
  // that had lost nothing and, with the patterns the other way round, left `apps/web` unread)
  const packageAt = (rel) => { if (!ask()) return false; try { fs.lstatSync(path.join(projectRoot, rel, "package.json")); return true; } catch { return false; } };
  // a folder's real sub-folders, by name: no link (a Dirent of one is no directory), no dot folder, no node_modules
  const list = (rel) => {
    if (lists.has(rel)) return lists.get(rel);
    if (listed >= DS_WORKSPACE_DIRS) { cut = true; return []; }
    listed++;
    const r = readDirBounded(path.join(projectRoot, rel), DS_WORKSPACE_ENTRIES);
    if (r != null && r.truncated) cut = true;
    const names = r == null ? [] : r.entries.filter((e) => e.isDirectory() && e.name[0] !== "." && e.name !== "node_modules").map((e) => e.name).sort();
    lists.set(rel, names);
    return names;
  };
  // (a NAMED folder is asked once: a rush.json's hundred `apps/<name>` ask `apps` one time)
  const reals = new Map();
  const real = (rel) => {
    if (reals.has(rel)) return reals.get(rel);
    if (!ask()) return false;
    let is = false;
    try { is = fs.lstatSync(path.join(projectRoot, rel)).isDirectory(); } catch { /* no such folder */ }
    reals.set(rel, is);
    return is;
  };
  // The patterns still to follow: [pattern, how deep it was declared] — the project's own (0), then the ones a
  // workspace package's manifest declares for its own folder (`visit` gives them back: Yarn's nested worktrees),
  // DS_WORKSPACE_NESTED deep and as many as can be asked (each costs a question — review 1 of 1.35.2: counted to fifty,
  // sixty packages that each repeat the root's `workspaces` were "cut" with everything read); past either they are
  // declared and unread: said.
  const todo = patterns.map((p) => [p, 0]);
  // A `!negation` takes its folders out (1.35.3 — until then it removed nothing): the folders the patterns BEFORE it give,
  // as npm reads a list (a later pattern gives them back — review 1 of 1.35.3); the project's own and a workspace
  // package's for its folder (its place: where its next pattern is queued). DS_WORKSPACE_NEGATIONS alternatives, past
  // them said — each is asked of every folder given.
  const negations = []; // [an alternative's segment matchers, its place in the list]
  const negate = (p, at) => {
    // (asked before one is compiled: compiled past the bound, each costs as much — a list's alternatives, DS_WORKSPACE_BRACES
    // at most, may pass it by that many)
    if (negations.length >= DS_WORKSPACE_NEGATIONS) { cut = true; return; }
    const n = negation(p);
    if (n) for (const segs of n) negations.push([segs, at]);
  };
  patterns.forEach((p, k) => { if (p.trim()[0] === "!") negate(p.trim().slice(1), k); });
  let depth = 0, nested = 0, current = 0; // current: the place of the pattern being followed
  const negated = (rel) => { let parts = null; return negations.some(([segs, at]) => at > current && globMatch(segs, parts || (parts = rel.split("/")))); };
  const give = (rel) => {
    if (rel === "" || given.has(rel) || negated(rel) || !ask()) return;
    given.add(rel);
    const more = visit(rel);
    if (more === false) { stop = true; return; }
    for (const p0 of Array.isArray(more) ? more : []) {
      const p = p0.trim();
      if (p[0] === "!") { negate(rel + "/" + p.slice(1).trim(), todo.length); continue; }
      if (p === "" || p[0] === "/" || p[0] === String.fromCharCode(92)) continue; // (a path from a root: names none of the package's own folders)
      if (depth >= DS_WORKSPACE_NESTED || nested >= DS_WORKSPACE_ASKED) { cut = true; break; }
      nested++;
      todo.push([rel + "/" + p, depth + 1]);
    }
  };
  const walk = (rel, segs, i) => {
    if (stop) return;
    if (i === segs.length) { give(rel); return; }
    const s = segs[i], under = (name) => (rel === "" ? name : rel + "/" + name);
    if (s === "**") {
      walk(rel, segs, i + 1);
      for (const a of list(rel)) {
        walk(under(a), segs, i + 1);
        if (!packageAt(under(a))) for (const b of list(under(a))) walk(under(a) + "/" + b, segs, i + 1);
      }
    } else if (!s.includes("*")) {
      if (real(under(s))) walk(under(s), segs, i + 1); // (a NAMED folder is asked itself: a link to one names nothing)
    } else {
      const re = new RegExp("^" + s.split("*").map(escRe).join(".*") + "$");
      for (const name of list(rel)) if (re.test(name)) walk(under(name), segs, i + 1);
    }
  };
  for (let q = 0; q < todo.length && !stop; q++) {
    const p0 = todo[q][0];
    depth = todo[q][1];
    current = q;
    // Never upward, and a `!negation` removes nothing: such a pattern names none. A pattern the reader does not FOLLOW
    // is SAID (cut) — the project declared folders that went unread: one past DS_WORKSPACE_CHARS or
    // DS_WORKSPACE_SEGMENTS, a segment of more than two `*` (`ui-*`, `*-app`, `*-ui-*` are followed: more would make
    // its match polynomial in a folder's name), a brace list that cannot be expanded. Review 2 of 1.35.1: they were
    // dropped without a word, and the report said in sync.
    if (p0.trim()[0] === "!") continue;
    if (p0.length > DS_WORKSPACE_CHARS) { cut = true; continue; }
    const expanded = p0.includes("{") || p0.includes("}") ? braceExpand(p0) : [p0];
    if (!expanded) { cut = true; continue; }
    for (const p1 of expanded) {
      if (stop) break;
      // (a `\` is a separator on every platform: a manifest written on Windows is read the same on Linux)
      const segs = p1.split(String.fromCharCode(92)).join("/").trim().split("/").filter((x) => x !== "" && x !== ".");
      if (segs.some((x) => x === "..")) continue;
      if (segs.length > DS_WORKSPACE_SEGMENTS || segs.some((x) => x !== "**" && x.split("*").length > 3)) { cut = true; continue; }
      walk("", segs, 0);
    }
  }
  return cut;
}
// (the Set carries what a bound did: `cut` — a declared pattern, or a folder of one, was left unread — and `read`,
// the workspace manifests read, the root's aside)
function projectDependencies(projectRoot) {
  const names = new Set();
  let read = 0, cut = false;
  try {
    const realRoot = realRootOf(projectRoot);
    const pkg = manifestInto(realRoot, path.join(projectRoot, "package.json"), names);
    const declared = workspacePatterns(realRoot, projectRoot, pkg);
    cut = declared.more;
    // the root is a package of its own — an app, its `dependencies`: no guess at all (1.35.2's rule); and one that looks
    // like a library — not `private` (a private one is never published: its `main` is a script's), with a `name`,
    // `peerDependencies`, `main`, `module` or `exports` — keeps the first guessed level (`npm init` writes a `name` and a
    // `main`: a polyglot repository's `client/` stays its kit — review 2 of 1.35.3) but never the second (a library's
    // `examples/with-mui/` — review 1)
    const own = pkg != null && isRecord(pkg.dependencies) && Object.keys(pkg.dependencies).length > 0;
    const library = pkg != null && pkg.private !== true && (typeof pkg.name === "string" || isRecord(pkg.peerDependencies) || pkg.main != null || pkg.module != null || pkg.exports != null);
    const visit = (rel) => {
      const file = path.join(projectRoot, rel, "package.json");
      if (!projectFileInside(realRoot, file)) return true; // a folder that is no package
      if (read >= DS_WORKSPACE_MANIFESTS) { cut = true; return false; } // one more exists: said
      const sub = manifestInto(realRoot, file, names);
      if (!sub) return true;
      read++;
      return manifestWorkspaces(sub); // (the workspaces a workspace package declares itself, for its own folder)
    };
    // (a project that declares none is looked through one level down — `frontend/`, `client/` — and, when that level holds
    // no package at all, the next — `apps/web/` (1.35.3; never when the first holds one: a `web/` app beside `fixtures/x/`
    // — review 1); a bound of that guess is no declared folder left unread: never said. One with a workspace file that
    // names nothing it can read is looked through one level, as before)
    const guessed = !declared.declares, before = cut;
    cut = workspaceDirs(projectRoot, declared.patterns.length ? declared.patterns : own ? [] : ["*"], visit) || cut;
    if (guessed && !own && !library && !declared.patterns.length && read === 0) cut = workspaceDirs(projectRoot, ["*/*"], visit) || cut;
    if (guessed) cut = before;
  } catch { /* whatever a manifest holds, the registry is read with the names found so far */ }
  if (cut) { names.cut = true; names.read = read; }
  return names;
}
// → (cell) => does a usage row's cell cite one of the registry's libraries — as a whole word: `own` is not in "Dropdown".
// A `-` / `/` / `@` beside the name is a word's end: `@radix-ui/react-dialog` and `radix-ui` cite Radix, `react-bootstrap`
// Bootstrap, `MUI-X` and `@mui/material` MUI (review 8: a `-` taken for "another package" refused all of them — so
// `antd-mobile` cites antd, knowingly). A WEAK alias (dsAlias) only where a row CITES — dsCited.
// The parts of a usage cell that cite a library, apart from the component's own name: what a closed `(…)` or `[…]` holds —
// nested ones too (dsInside; review 11: only the innermost was read, `Modal (Bootstrap, large (lg))` cited nothing) —,
// what follows a dash set off by blanks, what precedes a colon — `Button (SLDS)`, `Button [SLDS]`, `Button — SLDS`,
// `SLDS: Button`; never `SLDS Button`, which no shape tells from `Pro Table`. The cell is bounded (DS_CELL_MAX).
const RE_DS_DASH = /\s[—–-]\s/;
function dsCited(cell) {
  const out = [dsInside(cell)];
  const dash = cell.search(RE_DS_DASH), colon = cell.indexOf(": ");
  if (dash !== -1) out.push(cell.slice(dash + 3));
  if (colon !== -1) out.push(cell.slice(0, colon));
  return out.join(" | ");
}
function dsCites(registry) {
  const res = registry.libraries.map((l) => ({ re: new RegExp(RE_WORD_BEFORE + escRe(l) + RE_WORD_AFTER, "iu"), weak: registry.weakLibraries.has(l.toLowerCase()) }));
  return (cell) => { let where = null; return res.some((x) => x.re.test(x.weak ? where == null ? (where = dsCited(cell)) : where : cell)); };
}
// A usage row's kind — the first cell's first word, EN / PT / ES: Reuse (used as is) · Extend (a new variant of a listed
// component) · New (nothing listed fits).
const RE_DS_KINDS = [
  ["reuse", /^(?:re-?use[ds]?|reusing|reutiliz\p{L}*|reaproveit\p{L}*|reus[oa]r?|existing|existentes?)(?![\p{L}\p{N}])/iu],
  ["extend", /^(?:extend(?:s|ed|ing)?|extension|estend\p{L}*|extens\p{L}*|extend\p{L}*|extiend\p{L}*|ampli\p{L}*|variant[es]?|variantes?)(?![\p{L}\p{N}])/iu],
  ["new", /^(?:new|nov[oa]s?|nuev[oa]s?|creat(?:e|ed|es)|cria(?:r|do|da)?|crea(?:r|do|da)?)(?![\p{L}\p{N}])/iu],
];
const dsKind = (cell) => { const c = dsCell(cell); const k = RE_DS_KINDS.find(([, re]) => re.test(c)); return k ? k[0] : null; };
// The [UI] Design System Usage section of a design → null (none) | { body, rows: [{ kind, name, key, cell, why }] }: every table
// row whose first cell is a kind word and whose second names a component (several in one cell — "Button, Dialog" — are one row
// each); a row still holding its slot ("[component in the registry]") is none. `cell` is the component cell as written (a
// library is named there: "Button (@mui/material)"), `why` the cells after it.
function designSystemUsage(design) {
  const sec = (trackSectionTable("ui") || []).find((s) => s.name === "Design System Usage");
  const body = sec && design != null ? extractSection(design, sec.syn, trackMarker("ui"), sec.loose) : null;
  if (body == null) return null;
  const rows = [];
  for (const t of mdTables(body)) {
    for (const r of t.rows) {
      const kind = dsKind(r[0] || "");
      if (!kind || r.length < 2 || dsNameSlot(r[1])) continue;
      const why = r.slice(2).filter((c) => c != null && !dsSlot(c)).map(dsCell).join(" · ").slice(0, DS_CELL_MAX * 2);
      // (several components in one cell are a row each — cut OUTSIDE parentheses, dsCellParts: `TextField (@mui/material,
      // outlined)` is one; review 9: cut anywhere, it was refused as "outlined)", on every commit since the first. Read
      // up to DS_USAGE_CELL characters — review 11: at 400, a component past a long cell's bound was never checked)
      for (const part of dsCellParts(String(r[1]).slice(0, DS_USAGE_CELL))) {
        const name = dsCell(dsOutside(part)); // "Button (@mui/material)" is Button, `Card (wide (2 cols), dense)` is Card
        const key = dsKey(name);
        if (key && rows.length < DS_MAX_USAGE_ROWS) rows.push({ kind, name, key, cell: dsCell(part), why });
      }
    }
  }
  return { body, rows };
}
// A New component whose name is a listed one's with a fork's affix — ButtonV2, Button2, NewButton, CustomButton, MyButton,
// ButtonCopy — or within an edit or two of it (Buton, DataTables): the listed component it is close to, else null.
const RE_DS_FORK_PRE = /^(?:new|custom|my|app|alt|base|the)(?=.{3})/;
const RE_DS_FORK_POST = /(?<=.{3})(?:v?\d+|new|custom|alt|copy|alternative)$/;
const dsNearLimit = (c) => (c.length >= 9 ? 2 : c.length >= 5 ? 1 : 0);
const dsHintLimit = (c) => Math.max(1, Math.floor(c.length / 3)); // closestName's own default
// closestName over the listed keys an edit distance within `limit` could reach at all: two names differ by at least their
// lengths' difference, so a 500-row registry costs a comparison only for the few names of about that length (and a name past
// DS_NAME_MAX is compared with none).
const dsClosest = (key, keys, limit) => (key.length > DS_NAME_MAX ? null
  : closestName(key, keys.filter((k) => k !== key && k.length <= DS_NAME_MAX && Math.abs(k.length - key.length) <= limit(k)), limit));
function dsNearComponent(key, registry, listed) {
  const stripped = [key.replace(RE_DS_FORK_PRE, ""), key.replace(RE_DS_FORK_POST, ""), key.replace(RE_DS_FORK_PRE, "").replace(RE_DS_FORK_POST, "")];
  const fork = registry.components.find((c) => c.key !== key && stripped.includes(c.key));
  if (fork) return fork;
  const near = dsClosest(key, listed, dsNearLimit);
  return near ? registry.components.find((c) => c.key === near) : null;
}
// Is the design-system check an approval check for this feature? The Reuse & Integration rule: a plain feature of size m / l.
const designSystemGated = (kind, size) => designReuseGated(kind, size);
// What a feature's usage rows say against the registry → { reuse, extend, news (the rows by kind), problems: [{ code, name,
// near? }] } — codes: unknown (a Reuse / Extend names a component the registry doesn't list, nor one of a declared library),
// listed (a New is already in the registry — unless its row there says `_From: <slug>_`: this feature's own component, added
// by its finish), near (a New close to a listed one whose notes never mention it), no-why (a New without a reason). slug: the
// feature. Only the first DS_NEAR_ROWS rows that need one pay a name comparison (the did-you-mean, the near test).
function designSystemFindings(usage, registry, slug) {
  const byKey = new Map(registry.components.map((c) => [c.key, c]));
  const listed = [...byKey.keys()];
  const cites = dsCites(registry);
  const fromLibrary = (r) => cites(r.cell);
  const by = { reuse: [], extend: [], new: [] };
  const problems = [];
  let compare = DS_NEAR_ROWS;
  for (const r of usage.rows) {
    by[r.kind].push(r);
    const entry = byKey.get(r.key);
    if (r.kind !== "new") {
      if (registry.keys.has(r.key) || fromLibrary(r)) continue;
      const hint = compare-- > 0 ? dsClosest(r.key, listed, dsHintLimit) : null;
      problems.push(Object.assign({ code: "unknown", name: r.name }, hint ? { near: byKey.get(hint).name } : {}));
      continue;
    }
    if (registry.keys.has(r.key)) {
      const own = !!slug && registry.origins.get(r.key) === slug;
      if (!own) problems.push({ code: "listed", name: r.name, near: entry ? entry.name : r.name });
      else if (!r.why) problems.push({ code: "no-why", name: r.name });
      continue;
    }
    const near = compare-- > 0 ? dsNearComponent(r.key, registry, listed) : null;
    const mentions = (c) => new RegExp(RE_WORD_BEFORE + escRe(c.name) + RE_WORD_AFTER, "iu").test(r.why);
    if (near && !mentions(near)) problems.push({ code: "near", name: r.name, near: near.name });
    else if (!r.why) problems.push({ code: "no-why", name: r.name });
  }
  return { reuse: by.reuse, extend: by.extend, news: by.new, problems };
}
// doctor's `ui-design-system` over an (active) design of a +ui feature → { id, status, detail, state }. States: no-section (the
// design has no Design System Usage section — an optional one at size s; `ui-sections` owns a missing one) · unfilled (still the
// scaffold: `ui-sections` and the placeholder gate own it) · no-registry · empty-registry (the file lists no component and
// declares no library that is one — `packaged`) · na (the
// section's ONE line "n/a — <reason>") · no-rows (written, but no `Kind | Component | Why` row to check) · mismatch · ok.
// opts: { registry (designSystemRegistry's), approval (approvals.design — its `designSystem` stamp), gate (the feature's size
// when the check may FAIL — an approval being made, or a design not cleanly approved yet: doctor.js designSystemSettled —
// no-rows and mismatch fail there), slug (the feature: its own registered components), lang }. A design approved before the
// check existed passes with a note (the weigh rule); a missing registry only ever warns — there is nothing to agree with.
function designSystemCheck(design, lang, opts = {}) {
  const Q = i18n.msg(lang).quality, id = "ui-design-system";
  const legacy = isRecord(opts.approval) && opts.approval.designSystem !== true;
  const out = (status, detail, state) => (status !== "pass" && legacy ? { id, status: "pass", detail: Q.dsLegacy(detail, DS_SINCE), state, legacy: true } : { id, status, detail, state });
  const sec = (trackSectionTable("ui") || []).find((s) => s.name === "Design System Usage");
  const st = sec ? sectionState(design || "", [sec], trackMarker("ui"), { size: "m", lang })[0].status : "missing";
  if (st === "missing") return out("pass", Q.dsNoSection, "no-section");
  if (st === "unfilled" || st === "template") return out("pass", Q.dsUnfilled, "unfilled");
  // (a design that uses no component has nothing to agree with, registry or none — asked FIRST: with no registry yet it
  // was told to create one — 1.35 review 10)
  if (st === "na") return out("pass", Q.dsNa, "na");
  const reg = opts.registry;
  if (!reg) return out("warn", Q.dsNoRegistry, "no-registry");
  // A registry that lists no component has nothing to agree with — unless it builds on a library that IS one (`packaged`:
  // a dependency of package.json, a scoped package). Then it is library-only on purpose and every row is checked, as with
  // components. A `_Libraries:_` line of free text ("not yet", in any words and any language) declares none.
  if (!reg.keys.size && !reg.packaged) return out("warn", reg.libraries.length ? Q.dsEmptyRegistryLibraries(reg.libraries.slice(0, 3).join(", ")) : Q.dsEmptyRegistry, "empty-registry");
  const usage = designSystemUsage(design);
  const bad = opts.gate ? "fail" : "warn";
  const gated = (d) => (opts.gate ? Q.dsGate(d, opts.gate) : d);
  if (!usage || !usage.rows.length) return out(bad, gated(Q.dsNoRows), "no-rows");
  const f = designSystemFindings(usage, reg, opts.slug);
  if (f.problems.length) {
    const items = f.problems.slice(0, 6).map((p) => Q.dsProblem[p.code](p.name, p.near));
    if (f.problems.length > 6) items.push(Q.xacMore(f.problems.length - 6));
    return out(bad, gated(Q.dsMismatch(f.problems.length, items.join("; "))), "mismatch");
  }
  // (the note is about the COMPONENT rows this check reads — a token table past its cap changes nothing here)
  return out("pass", Q.dsOk(f.reuse.length, f.extend.length, f.news.length) + (reg.total.components > reg.components.length ? "; " + Q.dsTruncated(reg.components.length, reg.total.components) : ""), "ok");
}
// doctor's ui-deprecated (1.37) over an (active) design of a +ui feature → { id, status, detail }: each component a Reuse / Extend
// row names that the registry marks `_Deprecated:_` (registry.deprecated: its key → its replacement) is a WARN naming the
// replacement as the registry writes it (its row's name, else the marker's spelling — review 2: the name the warn prints is the
// one that silences it) — unless the row's notes name it AS A COMPONENT (a word or two adjacent ones, as the marker's text is
// read, in that letter case: review 1, "the delete-confirmation dialog" is prose, `Dialog` / <Dialog /> / "Dialog lacks a
// sheet" name it: the team keeps this one on purpose and says why); once per component;
// a New row is not asked (`listed` is ui-design-system's). Never a fail, never an approval check, no stamp: the registry moves on
// after an approval (a component deprecated later), and the warn is for the work still to do. opts: { registry } (none, or one
// with no deprecated row: a pass).
// (its letters and digits as written, case and accents kept — in one Unicode form: review 2, an NFD `á` in the notes is the
// registry's NFC `á`)
const dsLetters = (s) => String(s).normalize("NFC").replace(/[^\p{L}\p{N}]+/gu, "");
// A deprecated row's replacement as the registry writes it — the replacement's row name, else the marker's text, else "" (1.37
// review 2: the name doctor's warn prints is the one that silences it; 1.39: the project report's `deprecatedUses` names it so
// too — ONE expression). names: the registry's key → row name (built once by a caller asking many keys).
const dsReplacement = (reg, key, names = new Map(reg.components.map((c) => [c.key, c.name]))) => names.get(dsKey(reg.deprecated.get(key))) || reg.deprecated.get(key) || "";
function designSystemDeprecatedCheck(design, lang, opts = {}) {
  const Q = i18n.msg(lang).quality, id = "ui-deprecated";
  const dep = opts.registry && opts.registry.deprecated && opts.registry.deprecated.size ? opts.registry.deprecated : null;
  const usage = dep ? designSystemUsage(design) : null;
  const names = new Map(dep ? opts.registry.components.map((c) => [c.key, c.name]) : []);
  const items = [], seen = new Set();
  for (const r of usage ? usage.rows : []) {
    if (r.kind === "new" || !dep.has(r.key) || seen.has(r.key)) continue;
    const use = dsReplacement(opts.registry, r.key, names), as = dsLetters(use);
    if (dsNameIn(r.why, Infinity, (x, t) => dsLetters(t) === as)) continue;
    seen.add(r.key);
    items.push(Q.dsDeprecatedItem(r.name, use));
  }
  if (!items.length) return { id, status: "pass", detail: Q.dsDeprecatedNone };
  const shown = items.slice(0, 6).concat(items.length > 6 ? [Q.xacMore(items.length - 6)] : []);
  return { id, status: "warn", detail: Q.dsDeprecated(items.length, shown.join("; ")) };
}

// --- 1.38 doctor's ui-states: [UI] UI States' state matrix -------------------------------------------------------------------------
// The matrix is the scaffold's own table, recognised by its a11y header cell — a header cell whose words ARE quality.uiStateA11y's in
// any language ("Announced · focus", "Anunciado · foco"; from the corpus, markdown.js uiStateNames: an English doctor loads no other
// language) —, never by its rows: a state machine (State | Event | Next state) or a contract table carries no such header. The
// views are the columns strictly between the first (the state) and that cell — one whose header holds no letter or digit, or is
// a slot or a generic word, is none —; the a11y column and every column after it are never judged (the critic and the reviewer
// judge what they say). Only the section ui-sections reads (extractSection), its tables outside comments and fences (mdTables).
// Bounded: US_TABLES tables, US_ROWS rows each, US_VIEWS view columns, the anchor looked for in a header's first US_HEADER cells
// (1.39), every cell cut to US_CELL before any regex — a bound that drops input says so (usTruncated).
const UI_STATES_CHECK = "ui-states";
const US_TABLES = 10;
const US_ROWS = 60;
const US_VIEWS = 12;
const US_HEADER = 64; // (1.39, BS-5) a header's cells read for the anchor — past them, with none found, said (`truncated.views`;
// usTruncated names this bound too — 1.39.0 review 1, BU-5)
const US_CELL = 400;
const US_SHOWN = 5; // states named per view (or per no-row item), the rest counted
// a text's words as the matrix compares them: accents folded, lower case, letters and digits
const usWords = (s) => String(s).slice(0, US_CELL).normalize("NFD").replace(/\p{M}+/gu, "").toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
let US_VOCAB = null, US_VOCAB_OF = null;
function usVocab() {
  const names = uiStateNames();
  if (US_VOCAB_OF !== names) {
    US_VOCAB = { labels: names.labels.map(([id, l]) => [id, usWords(l)]).filter(([, w]) => w.length), a11y: new Set(names.a11y.map((l) => usWords(l).join(" "))) };
    US_VOCAB_OF = names;
  }
  return US_VOCAB;
}
// The state a row's first cell names → its id | null: the cell's words begin with a label's (any language), the label's last word
// perhaps the start of a longer one — `Errors`, `Error — recoverable`, `Loading (skeleton)`, `Exito`. No synonym: a renamed row
// ("Spinner") names none, and the warn names the label to use.
function uiStateOf(cell, vocab) {
  const w = usWords(cell);
  for (const [id, l] of vocab.labels) {
    if (w.length < l.length) continue;
    let k = 0;
    while (k < l.length - 1 && w[k] === l[k]) k++;
    if (k === l.length - 1 && w[k].startsWith(l[k])) return id;
  }
  return null;
}
// A view cell → "open" (nothing in it, a slot, a generic word — TBD, "—" —, an n/a with a reason under four words) · "na" (n/a —
// a reason of four words or more: markdown.js naAnswer) · "designed" (anything else — what it says is the critic's to judge).
function uiStateCell(c0) {
  const c = String(c0 == null ? "" : c0).slice(0, US_CELL).trim();
  if (dsSlot(c)) return "open";
  const na = naAnswer([c]);
  return na === "na" ? "na" : na ? "open" : "designed";
}
// [UI] UI States' matrices → null (no such section) | { tables: [{ index (the table's place in the section, from 1), views (their
// header cells), gaps: [{ code: "no-row", id } | { code: "open", id, view (its place in views) }] }], truncated: { tables, rows,
// views } }. `ids`: the states asked, in order (the feature language's uiStateLabels keys). Several rows naming one state are
// joined: a view is answered when one of them answers it. A row whose ONLY view cell holding a letter or digit is an n/a answers
// every view (one n/a says why the state does not exist here).
function uiStateMatrix(design, ids) {
  const sec = (trackSectionTable("ui") || []).find((s) => s.name === "UI States");
  const body = sec ? extractSection(design || "", sec.syn, trackMarker("ui"), sec.loose) : null;
  if (body == null) return null;
  const vocab = usVocab();
  const found = mdTables(body);
  const truncated = { tables: found.length > US_TABLES, rows: false, views: false };
  const tables = [];
  found.slice(0, US_TABLES).forEach((t, i) => {
    const a = t.header.slice(0, US_HEADER).findIndex((h) => vocab.a11y.has(usWords(h).join(" ")));
    if (a < 0 && t.header.length > US_HEADER) truncated.views = true; // (the anchor may sit past the cells read: said)
    let cols = [];
    for (let k = 1; k < a; k++) if (!dsSlot(t.header[k])) cols.push(k);
    if (!cols.length) return;
    if (cols.length > US_VIEWS) { truncated.views = true; cols = cols.slice(0, US_VIEWS); }
    if (t.rows.length > US_ROWS) truncated.rows = true;
    const answered = new Map(); // state id → the view columns answered
    for (const r of t.rows.slice(0, US_ROWS)) {
      const id = uiStateOf(r[0] || "", vocab);
      if (!id) continue;
      const set = answered.get(id) || answered.set(id, new Set()).get(id);
      const kinds = cols.map((k) => uiStateCell(r[k]));
      const worded = cols.map((k) => RE_DS_WORD.test(String(r[k] == null ? "" : r[k]).slice(0, US_CELL)));
      const rowNa = worded.filter(Boolean).length === 1 && kinds[worded.indexOf(true)] === "na";
      cols.forEach((k, j) => { if (rowNa || kinds[j] !== "open") set.add(k); });
    }
    const gaps = [];
    for (const id of ids) {
      const set = answered.get(id);
      if (!set) { gaps.push({ code: "no-row", id }); continue; }
      cols.forEach((k, j) => { if (!set.has(k)) gaps.push({ code: "open", id, view: j }); });
    }
    tables.push({ index: i + 1, views: cols.map((k) => dsCell(t.header[k])), gaps });
  });
  return { tables, truncated };
}
// doctor's ui-states (1.38) over an (active) design of a +ui feature → { id, status, detail, state }. States: unfilled (the section
// missing, still the scaffold — its untouched matrix included — or holding nothing: ui-sections and the placeholder gate own it) ·
// na (the section's ONE line "n/a — <reason>") · no-matrix (no anchored table: a prose matrix is not checked) · ok · open (a gap: a
// listed state with no row, or a view whose cell is neither designed nor n/a — a WARN at size m / l and with no size) · small (the
// same at size s: a pass whose note names the gaps). Never a fail, never an approval check, no stamp: no design before 1.38 holds the
// anchored header. opts: { size }.
function uiStatesCheck(design, lang, opts = {}) {
  const Q = i18n.msg(lang).quality, id = UI_STATES_CHECK;
  const out = (status, detail, state) => ({ id, status, detail, state });
  const sec = (trackSectionTable("ui") || []).find((s) => s.name === "UI States");
  const st = sec ? sectionState(design || "", [sec], trackMarker("ui"), { size: "m", lang })[0].status : "missing";
  if (st === "missing" || st === "unfilled" || st === "template") return out("pass", Q.usUnfilled, "unfilled");
  if (st === "na") return out("pass", Q.usNa, "na");
  const ids = Object.keys(Q.uiStateLabels);
  const m = uiStateMatrix(design, ids);
  const cut = m && (m.truncated.tables || m.truncated.rows || m.truncated.views) ? "; " + Q.usTruncated(US_TABLES, US_ROWS, US_VIEWS, US_HEADER) : "";
  if (!m || !m.tables.length) return out("pass", Q.usNone + cut, "no-matrix");
  const named = (labels) => labels.slice(0, US_SHOWN).concat(labels.length > US_SHOWN ? [Q.xacMore(labels.length - US_SHOWN)] : []).join(", ");
  const items = [];
  let n = 0, views = 0;
  for (const t of m.tables) {
    const parts = [];
    const noRow = t.gaps.filter((g) => g.code === "no-row").map((g) => Q.uiStateLabels[g.id]);
    if (noRow.length) parts.push(Q.usNoRow(named(noRow)));
    t.views.forEach((v, j) => {
      const open = t.gaps.filter((g) => g.code === "open" && g.view === j).map((g) => Q.uiStateLabels[g.id]);
      if (open.length) parts.push(Q.usView(v, named(open)));
    });
    items.push(...(m.tables.length > 1 ? parts.map((p) => Q.usTable(t.index, p)) : parts));
    n += t.gaps.length;
    views += t.views.length;
  }
  if (!n) return out("pass", Q.usOk(views, ids.length) + cut, "ok");
  const d = Q.usOpen(n, items.slice(0, 6).concat(items.length > 6 ? [Q.xacMore(items.length - 6)] : []).join("; ")) + cut;
  return opts.size === "s" ? out("pass", Q.usSmall(d), "small") : out("warn", d, "open");
}
// The task brief's "Design system" part, for a task that builds what the user sees (tasks.js uiTask) → null (no registry, or it
// lists nothing) | { file (the registry, as given), components: [{ kind, name, path, variants, notes, why }] (the design's rows
// with their registry entry, bounded), omitted, unknown (names the registry doesn't list), sources, libraries, tokens (how
// many the registry holds), rows (the design's usage rows — 0: the brief says to read the registry itself), units (1.39: the
// units table's rows quoted { rows: [{ props, units }], more } | null — a registry holding only a units table opens the part) }.
function briefDesignSystem(root, design) {
  const reg = designSystemRegistry(root);
  if (!reg || (!reg.keys.size && !reg.tokens.length && !reg.libraries.length && !reg.units)) return null;
  const usage = design == null ? null : designSystemUsage(design);
  const rows = usage ? usage.rows : [];
  const byKey = new Map(reg.components.map((c) => [c.key, c]));
  const components = [], unknown = [], seen = new Set();
  const cites = dsCites(reg);
  let omitted = 0, budget = DS_BRIEF_CHARS;
  for (const r of rows) {
    if (seen.has(r.kind + ":" + r.key)) continue;
    seen.add(r.kind + ":" + r.key);
    const c = byKey.get(r.key);
    if (!reg.keys.has(r.key) && r.kind !== "new" && !cites(r.cell)) unknown.push(r.name);
    // (a library's component keeps its cell — "TextField (@mui/material)": where it comes from)
    const e = { kind: r.kind, name: c ? c.name : r.kind === "new" ? r.name : r.cell || r.name, path: c ? c.path : "", variants: c ? c.variants : "", notes: c ? c.notes : "", why: r.why };
    const size = e.name.length + e.path.length + e.variants.length + e.notes.length + e.why.length + 20;
    if (components.length < DS_BRIEF_MAX && size <= budget) { components.push(e); budget -= size; } else omitted++;
  }
  // (1.39) the units table's first rows whose text (`a, b: rem, %` and its ` · `) fits DS_BRIEF_UNITS, a bound of its own (the
  // components' budget untouched); `more`: the rows not quoted — past the bound, and the table's `past`
  let units = null;
  if (reg.units) {
    let left = DS_BRIEF_UNITS;
    units = { rows: [], more: 0 };
    for (const r of reg.units.rows) {
      const size = r.props.join(", ").length + r.units.join(", ").length + 5; // (`: ` and ` · `)
      if (size > left) break;
      units.rows.push({ props: r.props, units: r.units });
      left -= size;
    }
    units.more = reg.units.rows.length - units.rows.length + reg.units.past;
  }
  return { file: reg.file, components, omitted, unknown, sources: reg.sources, libraries: reg.libraries, tokens: reg.total.tokens, rows: rows.length, units };
}

// ---------------------------------------------------------------------------
// A project path and whether it is there (1.41: moved verbatim from design-system.js, which links them back — the registry's
// stalePath reads them, and so do a lesson's _Target:_ and a Reference Examples row's Copy cell, eager readers)
// ---------------------------------------------------------------------------
// A word of a registry row's path cell as a project path — decided on its TEXT before any fs call (the Reuse section's rule: a
// network path, an absolute path elsewhere or a `..` out of the project names nothing) — or null when it is no path of the
// project: a package (`@mui/x-data-grid`), `n/a`, a URL, prose. A `:12` / `#L12` anchor is dropped (implementsPath).
function projectPath(root, word) {
  const w = implementsPath(word);
  if (!w || w.startsWith("@") || /^https?:/i.test(w) || /^n\/a$/i.test(w) || !/[/.]/.test(w) || /[<>"|?*]/.test(w) || isNetworkPath(w)) return null;
  const abs = path.resolve(root, w);
  return abs !== root && isInsideDir(root, abs) ? toPosix(path.relative(root, abs)) : null;
}
// Does the project path name something on disk — reached WITHOUT following a link: a symlink or a junction on the way (it may
// lead out of the project, or to a share) is where the walk stops, and counts as there.
function onDisk(root, rel) {
  let cur = root;
  for (const seg of rel.split("/")) {
    cur = path.join(cur, seg);
    let st;
    try { st = fs.lstatSync(cur); } catch { return false; }
    if (st.isSymbolicLink()) return true;
  }
  return true;
}

// ---------------------------------------------------------------------------
// (1.41) Reference examples — .specs/steering/structure.md's `## Reference Examples` table: Pattern · Copy · Applies to
// ---------------------------------------------------------------------------
// The files a team points its agents to ("copy the shape of this file for that pattern"), read as a TABLE only — prose and bullets
// are never mined (a section without a table is said as not read). The section's first table (outside comments and fences): the
// Copy column by its header, else the 2nd; Applies to by its header, else the 3rd; Pattern by its header, else the 1st (a column a
// header already took is never taken again). A row whose Copy cell is empty, a dash or a template slot is skipped; at most
// REF_EXAMPLES_ROWS rows read (`truncated` counts the rest), each cell cut at REF_EXAMPLES_CELL characters. Why a table in
// structure.md and not a fileMatch steering file: a front-mattered steering file governs the approvals (each edit flags every
// approved feature its patterns match), and exemplars change with the code; structure.md without front matter governs nothing.
// Readers: the brief's Reference examples part (the rows for the task's files) and doctor's `reference-examples` (the gone files).
const REF_EXAMPLES_SYN = ["reference examples", "exemplos de referência", "exemplos de referencia", "ejemplos de referencia"];
const REF_EXAMPLES_COLS = { pattern: ["pattern", "padrão", "padrao", "patrón", "patron"], copy: ["copy", "copiar", "copia"],
  appliesTo: ["applies to", "aplica-se a", "aplica se a", "se aplica a", "aplica a"] };
const REF_EXAMPLES_ROWS = 30;
const REF_EXAMPLES_CELL = 200;
const REF_EXAMPLES_CHECK = "reference-examples";
const REF_BRIEF_ROWS = 6; // rows a brief quotes…
const REF_BRIEF_CHARS = 1200; // …and their characters
const REF_GONE_LISTED = 6; // gone files doctor names (+ how many more)
// A code file's name: a file extension on its last segment (`src/routes` may be a folder: never judged). No document rule here —
// a `docs/runbook-template.md` exemplar is a file to copy too (the registry's stalePath has its own: never one predicate for two rules).
const RE_EXEMPLAR_FILE = /\.[A-Za-z][A-Za-z0-9]{0,9}$/;
const RE_TABLE_RULE = /^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)*\|?\s*$/;
const refCellKey = (c) => stripEnd(c.replace(/[*_`]/g, "").replace(/\s+/g, " ").trim().toLowerCase(), unitIn(":"));
// The structure.md table → { file, table: false } (a section without a table) | { file, table: true, rows: [{pattern, copy, appliesTo}],
// total, truncated } | null (no structure.md, no such section).
function referenceExamples(projectDir) {
  const file = path.join(specsRoot(projectDir), "steering", "structure.md");
  const text = readIfExists(file);
  if (text == null) return null;
  const body = extractSection(steeringFrontMatter(text).body, REF_EXAMPLES_SYN);
  if (body == null) return null;
  const rel = toPosix(path.relative(path.resolve(projectDir), file));
  const lines = stripFencedCode(stripHtmlComments(body)).split(/\r?\n/);
  const at = lines.findIndex((l, i) => /^\s*\|/.test(l) && i + 1 < lines.length && RE_TABLE_RULE.test(lines[i + 1]));
  if (at < 0) return { file: rel, table: false };
  const head = tableCells(lines[at]).map(refCellKey);
  const col = {};
  for (const k of Object.keys(REF_EXAMPLES_COLS)) { const i = head.findIndex((h) => REF_EXAMPLES_COLS[k].includes(h)); if (i >= 0) col[k] = i; }
  const taken = () => new Set(Object.values(col));
  [["pattern", 0], ["copy", 1], ["appliesTo", 2]].forEach(([k, d]) => {
    if (col[k] != null) return;
    const t = taken();
    col[k] = !t.has(d) ? d : [0, 1, 2, 3, 4, 5].find((i) => !t.has(i));
  });
  const rows = [];
  let read = 0, truncated = 0;
  for (let i = at + 2; i < lines.length && /^\s*\|/.test(lines[i]); i++) {
    if (read >= REF_EXAMPLES_ROWS) { truncated++; continue; }
    read++;
    const cells = tableCells(lines[i]);
    const cell = (k) => String(cells[col[k]] || "").trim().slice(0, REF_EXAMPLES_CELL);
    const copy = cell("copy");
    if (!copy || /^[-—–]$/.test(copy) || /^\[[^\]]*\]$/.test(copy)) continue; // empty, a dash, a slot
    rows.push({ pattern: cell("pattern"), copy, appliesTo: cell("appliesTo") });
  }
  return { file: rel, table: true, rows, total: rows.length, truncated };
}
// A Copy cell as ONE path: its backticks stripped, a markdown link unwrapped.
function exemplarPath(cell) {
  const t = stripEnds(String(cell || "").trim(), unitIn("`")).trim();
  const link = /^\[[^\]]*\]\(\s*([^)\s]+)\s*\)$/.exec(t);
  return link ? stripEnds(link[1], unitIn("`<>")) : t;
}
// (1.41.0 review 1) A Copy cell naming MORE than one path — a second code span holding one, or `,` / `;` / and (PT e, ES y) between
// two of them: "`a.js`, `b.js`", "a.js and b.js", "src/ui/, src/ui/Card.tsx" — is a DOUBT: which one the row means is not read, so it
// is never judged gone and the brief quotes the cell as written. A note beside ONE path ("x.ts (see README.md)", "x.ts (the old one,
// with its verify)") is no list. Path-like: a word holding a `/`, or a `.` before a letter or digit (`a.js`, `src/ui`, also `e.g` —
// a doubt is only never judged). (1.41.0 review 2) A cell whose path reading (exemplarPath — what projectPath / implementsPath read)
// is in the ANNOTATED single-path form — a path, a blank, then `(`, `—`, `–` or `- ` (RE_IMPL_ANNOTATED, the form implementsPath
// reads as ONE path) — is no list, whatever its note holds: the list test read the note too, and a gone file beside "res.json(),
// then …" or "(see `docs/README.md`)" became a doubt the brief quoted. The rule is one file per Copy cell — two files are two rows;
// this doubt is only the safety net for a cell that lists them anyway.
const RE_EXEMPLAR_LIST = /[,;]|\s(?:and|e|y)\s/i;
const pathLike = (text) => text.split(/\s+/).some((w) => /\/|\.[\p{L}\p{N}]/u.test(w));
function exemplarMany(cell) {
  const s = String(cell || "");
  if (RE_IMPL_ANNOTATED.test(exemplarPath(s))) return false;
  if ((s.match(/`[^`]*`/g) || []).filter(pathLike).length > 1) return true;
  return s.replace(/`/g, " ").split(RE_EXEMPLAR_LIST).filter(pathLike).length > 1;
}
// Is a Copy cell a file that is gone? Only when it is a project path (projectPath — its text decides first) naming a file (an
// extension), its first segment is on disk and the file is not. Anything else — a folder, a package, a root-level file, a gone first
// folder, `file.py::func`, `x.ts#name`, a URL, prose, a cell naming several files (exemplarMany) — is not judged: one reading per
// cell. → the gone file's project path | null
function exemplarGone(root, cell) {
  if (exemplarMany(cell)) return null;
  const rel = projectPath(root, exemplarPath(cell));
  return rel != null && RE_EXEMPLAR_FILE.test(rel) && onDisk(root, rel.split("/")[0]) && !onDisk(root, rel) ? rel : null;
}
// The rows a task's brief quotes (targets: its _Implements:_ paths, briefTargets): a row whose Applies-to globs match one (a glob
// as a fileMatch pattern matches — steeringGlobMatch, a folder as "dir/"), or — without a glob — whose Copy file sits in a target's
// folder. A gone file is named, never quoted; a cell naming several files (exemplarMany) is quoted as written (`asWritten`), never
// judged; at most REF_BRIEF_ROWS rows within REF_BRIEF_CHARS (`omitted` counts the rest). (1.41.0 review 3) A cell in the annotated
// single-path form (RE_IMPL_ANNOTATED on its exemplarPath reading) is quoted as written too — as its path reading the brief wrapped
// "`a.js` (note)" in a span of its own (a stray backtick) and nested the spans of "Svc (`a.js`, `b.js`)"; judged by its path still.
// (1.42 B142-08) So is a cell whose path reading still holds a backtick ("`a.js`, the handler", "`a.js` the handler": neither a
// list nor annotated) — the renderer's own condition: a text holding a backtick can't sit inside the one code span it wraps a path
// in. Rendering only: exemplarGone, exemplarMany and doctor read the cell as before.
// → { file, quoted: [{pattern, copy (its path — the cell itself when asWritten), appliesTo, asWritten?}], gone: [path], omitted, total }
// | null (no row in the table).
function briefExamples(projectDir, targets) {
  const ref = referenceExamples(projectDir);
  if (!ref || !ref.total) return null;
  const root = path.resolve(projectDir);
  const fold = (s) => (FOLD_CASE ? s.toLowerCase() : s);
  const tdirs = targets.map((t) => { const x = t.replace(/\/+$/, ""); return fold(RE_EXEMPLAR_FILE.test(x) ? path.posix.dirname(x) : x); });
  const globsOf = (cell) => cell.split(/[\s,;]+/).map((g) => stripEnds(g, unitIn("`"))).filter((g) => g && !/^(?:[-—–]|n\/a)$/i.test(g));
  const matches = (r) => {
    const globs = globsOf(r.appliesTo);
    if (globs.length) return targets.some((t) => globs.some((g) => steeringGlobMatch(g, t) || steeringGlobMatch(g, t + "/")));
    const rel = projectPath(root, exemplarPath(r.copy));
    return rel != null && tdirs.includes(fold(path.posix.dirname(rel)));
  };
  const quoted = [], gone = [];
  let omitted = 0, budget = REF_BRIEF_CHARS;
  for (const r of ref.rows.filter(matches)) {
    const reading = exemplarPath(r.copy);
    const asWritten = exemplarMany(r.copy) || RE_IMPL_ANNOTATED.test(reading) || reading.includes("`");
    const copy = asWritten ? r.copy : reading;
    const lost = exemplarGone(root, r.copy);
    if (lost) { gone.push(lost); continue; }
    const cost = r.pattern.length + copy.length + r.appliesTo.length;
    if (quoted.length >= REF_BRIEF_ROWS || cost > budget) { omitted++; continue; }
    budget -= cost;
    quoted.push(Object.assign({ pattern: r.pattern, copy, appliesTo: r.appliesTo }, asWritten ? { asWritten: true } : {}));
  }
  return { file: ref.file, quoted, gone, omitted, total: ref.total };
}
// doctor's `reference-examples` (project-level, like steering): warn — the rows whose Copy file is gone (exemplarGone; the first
// REF_GONE_LISTED named), the rows past REF_EXAMPLES_ROWS not read; pass — every row read is there, or the section holds no table
// (said: it is not read). No section, or a table without a real row: no entry.
// (1.41.0 review 1) Its reading — the table and each row's gone file — is made ONCE per project per engine call: spec_upgrade runs
// the full doctor per feature, and each feature lstat'ed every Copy path's folders again. Memoized in the read-cache scope under a
// key of its own (friction's timings memo), held with structure.md's text — a write of it in the call (forgetCached drops that
// text) reads the table again; each feature's doctor still words it in its own language.
const REF_EXAMPLES_MEMO = "\u0000refexamples:";
function referenceExamplesRead(projectDir) {
  const k = CTX.READ_CACHE ? REF_EXAMPLES_MEMO + readCacheKey(projectDir) : null;
  const text = k !== null ? readIfExists(path.join(specsRoot(projectDir), "steering", "structure.md")) : null;
  const m = k !== null ? CTX.READ_CACHE.get(k) : undefined;
  if (m && m.text === text) return m.read;
  const ref = referenceExamples(projectDir);
  const root = path.resolve(projectDir);
  const read = { ref, gone: ref && ref.table ? ref.rows.map((r) => exemplarGone(root, r.copy)).filter(Boolean) : [] };
  if (k !== null) CTX.READ_CACHE.set(k, { text, read });
  return read;
}
function referenceExamplesCheck(projectDir, lang) {
  const { ref, gone } = referenceExamplesRead(projectDir);
  if (!ref) return null;
  const Q = i18n.msg(lang).quality;
  if (!ref.table) return { status: "pass", detail: Q.refExamplesUnread(ref.file) };
  if (!ref.total && !ref.truncated) return null;
  const issues = [gone.length ? Q.refExamplesGone(gone.slice(0, REF_GONE_LISTED).map((p) => "`" + p + "`").join(", "), Math.max(0, gone.length - REF_GONE_LISTED), ref.file) : null,
    ref.truncated ? Q.refExamplesTruncated(ref.truncated, REF_EXAMPLES_ROWS, ref.file) : null].filter(Boolean);
  return issues.length ? { status: "warn", detail: issues.join("; ") } : { status: "pass", detail: Q.refExamplesOk(ref.total, ref.file) };
}

// ---------------------------------------------------------------------------
// Clarify — surface ambiguities/gaps in requirements before designing
// ---------------------------------------------------------------------------

// Rate limits in natural wording (EN/PT/ES), not just the literal "rate limit".
const RE_RATE_LIMIT = /rate[\s-]?limit|throttl|limites? de (?:pedidos|taxa|solicita[çc][õo]es)|limita[çc](?:[ãa]o|[õo]es) de taxa|l[íi]mites? de (?:peticiones|solicitudes|tasa)|limitaci[óo]n(?:es)? de tasa/i;
// +sec: a criterion for the caller who is NOT allowed (unauthenticated / unauthorized → denied), EN/PT/ES.
const RE_ACCESS_DENIED = /unauth(?:enticated|ori[sz]ed)|forbidden|(?<!\d)40[13](?!\d)|\bden(?:y|ies|ied)\b|\breject|n[ãa]o (?:autenticad|autorizad)|no (?:autenticad|autorizad)|\brecus|\brejeit|\bdeneg|\brechaz/i;
// +privacy: a data subject right written as a criterion (erasure / export / portability), EN/PT/ES.
const RE_SUBJECT_RIGHTS = /erasure|delet|export|portab|apag|elimin|supres|borrar|borrad/i;
// the constraint nudge: the words that make consistency a design question, by concept (a queue, events, async work,
// concurrency, transactions, retries) plus STRONG phrases that can only mean it (a message queue, an event bus, publishing an
// event, a background job, concurrent writes, a race condition, a distributed transaction, a webhook, Kafka…). A weak word alone
// is often something else — "click event", "Retry button", "Images load async", a statement listing "transactions" — so the
// nudge needs two DISTINCT concepts or one strong phrase (A review 7). Whole words; English ones in every spec, the feature
// language's own besides ("fila" is a queue in PT but a table row in ES, "cola" the reverse).
const CONSTRAINT_KINDS = ["strong", "queue", "event", "async", "concurrency", "transaction", "retry"];
const CONSTRAINT_SIGNALS = {
  en: {
    strong: "message[\\s-]+(?:queues?|brokers?|bus)|(?:job|task|work|delayed|dead[\\s-]+letter|retry)[\\s-]+queues?|event[\\s-]+(?:bus|buses|streams?|sourcing|stores?|brokers?)|event-driven" +
      "|(?:domain|integration)[\\s-]+events?|publish(?:es|ed|ing)?\\s+(?:[^\\s.;:!?]+\\s+){0,3}?events?|background[\\s-]+(?:jobs?|workers?|tasks?|processing|process(?:es)?)" +
      "|(?:queue|job)[\\s-]+workers?|(?:concurrent|simultaneous|parallel)[\\s-]+(?:writes?|updates?|edits?|modifications?|writers?|transactions?)|race[\\s-]+conditions?|lost[\\s-]+updates?" +
      "|double[\\s-]+(?:bookings?|spend(?:ing)?|charg(?:e|es|ed|ing))|distributed[\\s-]+(?:transactions?|locks?)|two[\\s-]+phase[\\s-]+commit|webhooks?|pub/sub|kafka|rabbitmq|sqs|sagas?",
    queue: "queue|queues|queued|enqueue|enqueues|enqueued|dequeue|dequeues|dequeued",
    event: "event|events",
    async: "async|asynchronous|asynchronously",
    concurrency: "concurrent|concurrently|concurrency|simultaneous|simultaneously",
    transaction: "transaction|transactions|transactional",
    retry: "retry|retries|retried|redeliver|redelivery|redelivered",
  },
  pt: {
    strong: "filas?\\s+de\\s+(?:mensagens|tarefas|trabalhos|jobs|eventos|processamento)|barramentos?\\s+de\\s+eventos|orientad[oa]s?\\s+a\\s+eventos|eventos?\\s+de\\s+dom[íi]nio" +
      "|publica(?:r|m|do|da|dos|das)?\\s+(?:[^\\s.;:!?]+\\s+){0,3}?eventos?|(?:tarefas?|trabalhos?|jobs?|processamentos?|processos?)\\s+em\\s+segundo\\s+plano" +
      "|(?:escritas|atualiza[çc][õo]es|edi[çc][õo]es|altera[çc][õo]es|grava[çc][õo]es)\\s+(?:concorrentes|simult[âa]neas|em\\s+paralelo)|condi[çc](?:[ãa]o|[õo]es)\\s+de\\s+corrida" +
      "|transa[çc](?:[ãa]o|[õo]es)\\s+distribu[íi]das?|commit\\s+em\\s+duas\\s+fases|(?:reserva|cobran[çc]a)\\s+dupla|duplo\\s+(?:d[ée]bito|pagamento)",
    queue: "fila|filas|enfileirad[oa]s?|enfileirar",
    event: "evento|eventos",
    async: "ass[íi]ncron[oa]s?|assincronamente",
    concurrency: "concorrente|concorrentes|concorr[êe]ncia|simult[âa]ne[oa]s?|simultaneamente",
    transaction: "transa[çc](?:[ãa]o|[õo]es)|transacional|transacionais",
    retry: "reenvio|reenvios|reenviad[oa]s?|nova\\s+tentativa|novas\\s+tentativas|retentativas?",
  },
  es: {
    strong: "colas?\\s+de\\s+(?:mensajes|tareas|trabajos|eventos|procesamiento)|bus(?:es)?\\s+de\\s+eventos|orientad[oa]s?\\s+a\\s+eventos|eventos?\\s+de\\s+dominio" +
      "|publica(?:r|n|do|da|dos|das)?\\s+(?:[^\\s.;:!?]+\\s+){0,3}?eventos?|(?:tareas?|trabajos?|jobs?|procesamientos?|procesos?)\\s+en\\s+segundo\\s+plano" +
      "|(?:escrituras|actualizaciones|ediciones|modificaciones)\\s+(?:concurrentes|simult[áa]neas|en\\s+paralelo)|condici(?:[óo]n|ones)\\s+de\\s+carrera" +
      "|transacci(?:[óo]n|ones)\\s+distribuidas?|confirmaci[óo]n\\s+en\\s+dos\\s+fases|doble\\s+(?:reserva|cobro|cargo|pago)",
    queue: "cola|colas|encolad[oa]s?|encolar",
    event: "evento|eventos",
    async: "as[íi]ncron[oa]s?|as[íi]ncronamente",
    concurrency: "concurrente|concurrentes|concurrencia|simult[áa]ne[oa]s?|simult[áa]neamente",
    transaction: "transacci[óo]n|transacciones|transaccional|transaccionales",
    retry: "reintento|reintentos|reintentar|reintentad[oa]s?",
  },
};
// One regex per language, a capture group per kind (strong first: "event bus" is one strong phrase, never the weak "event").
const CONSTRAINT_RE = new Map();
function constraintSignalRe(lang) {
  const l = lang === "pt" || lang === "es" ? lang : "en";
  if (!CONSTRAINT_RE.has(l)) {
    const alt = (k) => CONSTRAINT_SIGNALS.en[k] + (l === "en" ? "" : "|" + CONSTRAINT_SIGNALS[l][k]);
    CONSTRAINT_RE.set(l, new RegExp("(?<![\\p{L}\\p{N}_/-])(?:" + CONSTRAINT_KINDS.map((k) => "(" + alt(k) + ")").join("|") + ")(?![\\p{L}\\p{N}_/-])", "giu"));
  }
  return CONSTRAINT_RE.get(l);
}
// The answer (A review 7): multi-word phrases that state a consistency model, a delivery guarantee, idempotency or a locking
// strategy — EN / PT / ES, in any spec. Never a bare "consistent" / "eventually" / "atomic" / "isolation" ("consistent UI styling",
// "we will eventually add caching", "atomic design", "tenant isolation" answer nothing). ACID is matched upper-case only.
// The phrases that answer a race or a duplicate as well (idempotency, locking, atomic writes, the isolation level) — shared with
// the critical-flow answer below (RE_CRITICAL_ANSWER); the rest state a consistency model or a delivery guarantee only.
const LOCKING_ANSWERS = [
  "idempoten\\p{L}*", "exactly[\\s-]+once", "isolation[\\s-]+levels?", "(?:serializable|snapshot)[\\s-]+isolation",
  "(?:optimistic|pessimistic)[\\s-]+(?:locking|locks?|concurrency)", "dedup\\p{L}*", "atomicity", "atomically", "compare[\\s-]+and[\\s-]+(?:swap|set)",
  "exatamente[\\s-]+uma[\\s-]+vez", "n[íi]vel[\\s-]+de[\\s-]+isolamento", "bloqueio[\\s-]+(?:otimista|pessimista)", "concorr[êe]ncia[\\s-]+(?:otimista|pessimista)",
  "atomicidade", "atomicamente",
  "exactamente[\\s-]+una[\\s-]+vez", "nivel[\\s-]+de[\\s-]+aislamiento", "bloqueo[\\s-]+(?:optimista|pesimista)", "concurrencia[\\s-]+(?:optimista|pesimista)",
  "atomicidad", "at[óo]micamente",
];
const RE_CONSISTENCY_ANSWER = new RegExp("(?<![\\p{L}\\p{N}_])(?:" + [
  "eventual(?:ly)?[\\s-]+consisten(?:t|cy)", "strong(?:ly)?[\\s-]+consisten(?:t|cy)", "consistency[\\s-]+(?:models?|levels?|guarantees?)",
  "read[\\s-]+your[\\s-]+(?:own[\\s-]+)?writes", "at[\\s-]+(?:least|most)[\\s-]+once", "read[\\s-]+committed", "repeatable[\\s-]+read",
  "outbox(?:es)?", "two[\\s-]+phase[\\s-]+commit",
  "consist[êe]ncia[\\s-]+(?:eventual|forte|fraca)", "(?:eventualmente|fortemente)[\\s-]+consistentes?", "modelo[\\s-]+de[\\s-]+consist[êe]ncia",
  "pelo[\\s-]+menos[\\s-]+uma[\\s-]+vez", "no[\\s-]+m[áa]ximo[\\s-]+uma[\\s-]+vez", "commit[\\s-]+em[\\s-]+duas[\\s-]+fases",
  "consistencia[\\s-]+(?:eventual|fuerte|d[ée]bil)", "(?:eventualmente|fuertemente)[\\s-]+consistentes?", "modelo[\\s-]+de[\\s-]+consistencia",
  "al[\\s-]+menos[\\s-]+una[\\s-]+vez", "(?:como[\\s-]+m[áa]ximo|a[\\s-]+lo[\\s-]+sumo)[\\s-]+una[\\s-]+vez",
  "confirmaci[óo]n[\\s-]+en[\\s-]+dos[\\s-]+fases",
  ...LOCKING_ANSWERS,
].join("|") + ")(?![\\p{L}\\p{N}_])", "iu");
const RE_ACID = /(?<![\p{L}\p{N}_])ACID(?![\p{L}\p{N}_])/u;
const CONSTRAINT_MAX_WORDS = 3;
// The user's own text of a spec file (A review 1) — never the tool's: its visible lines (scanTaskLines: comments and fenced code
// out, inactive track sections dropped), minus every line that IS template text (glossUserParts over the line patterns the
// glossary check builds — the built-in templates of every track combination in the feature's language, the track blocks, the
// project's templates and track packs; a filled slot is the user's), minus a section still holding its `> **TODO**` sentinel
// (a track section nobody wrote yet), with template [slots] and code spans blanked. → the parts, newline-joined.
// opts.code (the critical-flow answer, 1.33): code spans kept and fenced code read too — `SELECT … FOR UPDATE` is an answer.
function userSpecText(text, tracks, sets, opts = {}) {
  const rows = scanTaskLines(activeDesign(String(text || ""), tracks));
  const skip = new Uint8Array(rows.length);
  let start = 0, todo = false;
  const close = (end) => { if (todo) for (let i = start; i < end; i++) skip[i] = 1; };
  rows.forEach((r, i) => {
    if (r.code) return;
    if (/^#{1,6}\s/.test(r.vis)) { close(i); start = i; todo = false; } else if (RE_TODO_SENTINEL.test(r.vis)) todo = true;
  });
  close(rows.length);
  const out = [];
  let size = 0;
  for (let i = 0; i < rows.length && size < 200000; i++) {
    if (rows[i].code && opts.code) { const v = rows[i].vis.slice(0, 4000); out.push(v); size += v.length; continue; }
    if (rows[i].code || skip[i] || !rows[i].vis.trim()) continue;
    for (const part of glossUserParts(rows[i].vis.slice(0, 4000), sets)) {
      const slots = part.includes("[") ? bracketPlaceholders(part, new Set()) : [];
      const kept = slots.reduce((a, p) => a.split(p).join(" "), part);
      const v = opts.code ? kept : kept.replace(/`[^`\n]*`/g, " ");
      out.push(v);
      size += v.length;
    }
  }
  return out.join("\n");
}
// The template lines userSpecText cuts out: the built-in ones in the feature's language, the project's own.
const specTemplateSets = (projectDir, lng) => [glossBuiltinLines(lng), glossProjectLines(projectDir, lng)].filter(Boolean);
// → { code: "consistency-unstated", signals: [≤ 3 words, in order of appearance — one per concept, each strong phrase] } | null.
// Reads the user's text of requirements.md and design.md (userSpecText — a pristine scaffold of any track, in any language, never
// fires it, nor does a template criterion the spec keeps as written). Answered (A review 2) anywhere in that text — /clarify folds
// the answer into requirements.md, and /grill asks in Phase 1 while design.md is still a template. Only for a plain feature (a
// bugfix restores behaviour; a spike has no design) and not with +dist (its Consistency Model / Delivery & Idempotency sections
// ask the same).
function constraintNudge(projectDir, dir, reqs, tracks, kind, lang) {
  if (kind !== "feature" || tracks.includes("dist")) return null;
  const lng = normalizeLang(lang || "en");
  const sets = [glossBuiltinLines(lng), glossProjectLines(projectDir, lng)].filter(Boolean);
  const text = userSpecText(reqs, tracks, sets) + "\n" + userSpecText(readIfExists(path.join(dir, "design.md")) || "", tracks, sets);
  const signals = [];
  const seen = new Set();
  let strong = false;
  for (const m of text.matchAll(constraintSignalRe(i18n.baseLang(lng)))) {
    const k = CONSTRAINT_KINDS[m.slice(1).findIndex((g) => g !== undefined)];
    const w = m[0].toLowerCase().replace(/\s+/g, " ");
    const key = k === "strong" ? "strong:" + w.replace(/s$/, "") : k; // "webhook" and "webhooks" are one signal
    if (k === "strong") strong = true;
    if (!seen.has(key)) { seen.add(key); if (signals.length < CONSTRAINT_MAX_WORDS) signals.push(w); }
    if (signals.length >= CONSTRAINT_MAX_WORDS && (strong || seen.size >= 2)) break;
  }
  if (!strong && seen.size < 2) return null;
  if (RE_CONSISTENCY_ANSWER.test(text) || RE_ACID.test(text)) return null;
  return { code: "consistency-unstated", signals };
}

// --- critical flows (1.33): a limited resource or a money flow, read-decide-write by nature ---
// A plain feature that sells stock, redeems a coupon, spends a balance or credits, books a seat / slot / appointment, accepts an
// invite, consumes a quota or takes a payment races itself: two identical requests in the same millisecond (a double click, a
// retried webhook) both read "1 left" and both write. The user never writes "concurrency", so ONE signal fires (never the two
// concepts the consistency nudge needs). By concept — the concept is also the cue key (h.kw) — English in every spec plus the
// feature language's (PT stock / existências, pt-BR estoque, cupão / cupom; ES inventario, cupón, citas, plazas). Whole words: a
// letter, digit, _ or - next to it is another word (zero-coupon, load-balance); a "/" is no boundary ("coupons/vouchers").
const CRITICAL_KINDS = ["stock", "coupon", "balance", "wallet", "credit", "booking", "reservation", "appointment", "seat", "slot", "ticket",
  "invite", "quota", "checkout", "payment", "charge", "subscription"];
const CRITICAL_SIGNALS = {
  en: {
    stock: "stocks?|inventor(?:y|ies)|out[\\s-]+of[\\s-]+stock|sold[\\s-]+out|oversell(?:s|ing)?|oversold",
    coupon: "coupons?|vouchers?|promo(?:tional)?[\\s-]+codes?|discount[\\s-]+codes?|gift[\\s-]+(?:cards?|certificates?|vouchers?)|redeem(?:s|ed|ing)?|redemptions?",
    balance: "balances?",
    wallet: "wallets?|top[\\s-]?ups?|(?:loyalty|reward|bonus)[\\s-]+points",
    credit: "credits|(?:store|account|prepaid|in-app|wallet|customer)[\\s-]+credits?|credit[\\s-]+(?:balances?|points|top[\\s-]?ups?)",
    booking: "bookings?|double[\\s-]+book(?:s|ed|ing|ings)?|waitlists?|waiting[\\s-]+lists?|first[\\s-]+come,?[\\s-]+first[\\s-]+served",
    reservation: "reservations?",
    appointment: "appointments?",
    seat: "seats?",
    slot: "slots?",
    ticket: "(?:sell(?:s|ing)?|sold|buy(?:s|ing)?|bought|book(?:s|ed|ing)?|purchas(?:e|es|ed|ing))[\\s-]+(?:[\\p{L}\\p{N}]+[\\s-]+){0,2}?tickets?" +
      "|ticket[\\s-]+(?:sales|inventory|allocations?)|(?:event|concert|show|match|flight|train|bus|movie|cinema|theat(?:re|er)|festival|lottery|raffle)[\\s-]+tickets?",
    invite: "invit(?:e|es|ed|ing|ations?)",
    quota: "quotas?|(?:plan|usage|account|seat|storage)[\\s-]+limits?",
    checkout: "checkouts?",
    payment: "payments?|payouts?|refund(?:s|ed|ing)?|chargebacks?|in-app[\\s-]+purchases?|(?:bank|wire|money|funds?)[\\s-]+transfers?|withdrawals?|deposits?" +
      "|paypal|adyen|braintree|mollie|klarna|razorpay|redsys|bizum|multibanco|mb[\\s-]+way|pagseguro|mercado[\\s-]+pago|ifthenpay|easypay",
    charge: "charges?|charged",
    subscription: "subscriptions?|(?:plan|tier)[\\s-]+(?:activations?|upgrades?|downgrades?|changes?)|free[\\s-]+trials?" +
      "|(?:upgrad(?:e|es|ed|ing)|downgrad(?:e|es|ed|ing)|activat(?:e|es|ed|ing)|cancel(?:s|led|ed|ling|ing)?)[\\s-]+(?:(?:the|their|a|your|his|her)[\\s-]+)?(?:plans?|subscriptions?|tiers?)",
  },
  pt: {
    stock: "estoques?|exist[êe]ncias|invent[áa]rios?",
    coupon: "cup[ãa]o|cup[õo]es|cupom|cupons|vales?[\\s-]+(?:de[\\s-]+)?(?:desconto|oferta|presente|compras?)|c[óo]digos?[\\s-]+(?:promocion(?:al|ais)|de[\\s-]+desconto)" +
      "|cart(?:[ãa]o|[õo]es)[\\s-]+(?:oferta|presente)",
    balance: "saldos?",
    wallet: "carteiras?[\\s-]+(?:digita(?:l|is)|virtua(?:l|is)|eletr[óô]nicas?)|pontos[\\s-]+de[\\s-]+(?:fidelidade|fideliza[çc][ãa]o)",
    credit: "cr[ée]ditos",
    booking: "listas?[\\s-]+de[\\s-]+espera",
    reservation: "reservas?",
    appointment: "marca[çc](?:[ãa]o|[õo]es)|agendamentos?",
    seat: "vagas|lugares[\\s-]+(?:dispon[íi]veis|livres|limitados|restantes|vagos|sentados|marcados)|lota[çc](?:[ãa]o|[õo]es)",
    slot: "hor[áa]rios[\\s-]+(?:dispon[íi]veis|livres)",
    ticket: "bilhetes?|ingressos",
    invite: "convites?|convid(?:ar|a|am|ou)",
    quota: "quotas?|cotas?|limites?[\\s-]+(?:do|de)[\\s-]+(?:plano|uso|utiliza[çc][ãa]o)",
    checkout: "finaliza(?:r|[çc][ãa]o)[\\s-]+(?:d[ao][\\s-]+|a[\\s-]+)?compras?",
    payment: "pagamentos?|reembols(?:os?|ar|a|ado|ados)|estornos?|transfer[êe]ncias?[\\s-]+(?:banc[áa]rias?|de[\\s-]+(?:dinheiro|fundos|saldo))|saques?",
    charge: "cobran[çc]as?|cobrar|cobrad[oa]s?",
    subscription: "subscri[çc](?:[ãa]o|[õo]es)|assinaturas?|ativa(?:r|[çc][ãa]o)[\\s-]+(?:d?o[\\s-]+)?plano|mudan[çc]as?[\\s-]+de[\\s-]+plano|planos?[\\s-]+pagos?|mensalidades?",
  },
  es: {
    stock: "inventarios?|existencias",
    coupon: "cup[óo]n|cupones|vales?[\\s-]+(?:de[\\s-]+)?(?:descuento|regalo|compras?)|c[óo]digos?[\\s-]+(?:promocional(?:es)?|de[\\s-]+descuento)" +
      "|tarjetas?[\\s-]+(?:de[\\s-]+)?regalo|canjes?|canje(?:ar|a|an)",
    balance: "saldos?",
    wallet: "monederos?|billeteras?|puntos[\\s-]+de[\\s-]+fidelidad",
    credit: "cr[ée]ditos",
    booking: "listas?[\\s-]+de[\\s-]+espera",
    reservation: "reservas?",
    appointment: "citas?",
    seat: "plazas|plaza[\\s-]+de[\\s-]+(?:aparcamiento|garaje|parking)|aforos?",
    slot: "horarios[\\s-]+(?:disponibles|libres)|huecos[\\s-]+(?:disponibles|libres)",
    ticket: "boletos|entradas[\\s-]+(?:para|del?)[\\s-]+(?:(?:el|la)[\\s-]+)?(?:concierto|evento|partido|espect[áa]culo|cine|teatro|festival)|(?:venta|compra)[\\s-]+de[\\s-]+entradas|vender[\\s-]+entradas",
    invite: "invitaci[óo]n|invitaciones|invit(?:ar|a|an|ó)",
    quota: "cuotas?|l[íi]mites?[\\s-]+(?:del?[\\s-]+)?(?:plan|uso)",
    checkout: "finalizar[\\s-]+(?:la[\\s-]+)?compra|pasarelas?[\\s-]+de[\\s-]+pago",
    payment: "pagos?|reembols(?:os?|ar|a|ado|ados)|devoluci[óo]n|devoluciones|transferencias?[\\s-]+bancarias?",
    charge: "cobros?|cobrar|cobrad[oa]s?",
    subscription: "suscripci[óo]n|suscripciones|activaci[óo]n[\\s-]+del?[\\s-]+plan|cambios?[\\s-]+de[\\s-]+plan|planes?[\\s-]+de[\\s-]+pago",
  },
};
// The payment gateways whose name is an everyday word in lower case ("a stripe", "a paddle"): capitalised only.
const RE_CRITICAL_PRODUCTS = /(?<![\p{L}\p{N}_-])(?:Stripe|STRIPE|Paddle)(?![\p{L}\p{N}_-])/gu;
// The everyday senses — the classifier's cue rules (classify.js CUE_KINDS, the data shape of tracks.js SIGNALS[track].cues), keyed
// by concept, over the LOWER-CASED text: "none" drops the hit. +tdd's own rules for "credit" (photo / film / course credits) and
// "charge" (in charge of, a battery's charge) run first — the same words, one list (SIGNALS.tdd.cues).
const CRITICAL_CUES = [
  // stock photos, the stock market, a stock Android, chicken stock, taking stock; an IT / data / asset inventory, an inheritance's
  // inventário (PT law)
  { kind: "near", on: ["stock"], then: "none",
    before: { words: ["chicken", "beef", "vegetable", "fish", "veal", "soup", "rolling", "laughing", "take", "takes", "taking", "took", "preferred", "penny",
      "blue-chip", "dividend", "asset", "assets", "data", "ansible", "api", "endpoint", "dependency", "software", "hardware", "server", "infrastructure",
      "cloud", "code", "service", "processing", ["fotos", "de"], ["imagens", "de"], ["imágenes", "de"], ["vídeos", "de"], ["bancos?", "de"], ["processo", "de"]],
    chars: 24, edge: "letter" },
    after: { words: ["photos?", "photography", "images?", "pictures?", "footage", "videos?", "music", "art", "artwork", "illustrations?", "icons?", "markets?",
      "exchanges?", "prices?", "tickers?", "quotes?", "options?", "splits?", "symbols?", "portfolios?", "brokers?", "charts?", "trading", "shares?", "holders?",
      "android", "firmware", "roms?", "kernels?", "characters?", "phrases?", "answers?", "certificates?", "cubes?", "judicial", "notarial", "orfanológico",
      ["of", { optional: ["the", "our", "all"] }, ["assets?", "data", "endpoints?", "apis?", "dependenc(?:y|ies)", "servers?", "services?", "software", "hardware", "processing", "skills?", "risks?"]],
      ["de", { optional: ["os", "as", "los", "las"] }, ["ativos", "activos", "dados", "datos", "tratamentos?", "tratamientos?", "dependências", "dependencias", "riscos", "riesgos",
        "servidores", "serviços", "servicios", "apis?", "endpoints", "software", "hardware"]]], chars: 32 } },
  // a bond's coupon (zero-coupon never matches: a "-" is part of the word); pt-BR's cupom fiscal is a sales receipt
  { kind: "near", on: ["coupon"], then: "none", before: { words: ["bonds?"], chars: 10, edge: "letter" },
    after: { words: ["rates?", "bonds?", "yields?", "fiscal", "fiscais"], chars: 12 } },
  // a load / work-life / white / colour balance, a trial balance, a balance sheet, the verb ("must balance", "to balance"); PT / ES
  // "saldos" are also a shop's sales (época de saldos, rebajas y saldos)
  { kind: "near", on: ["balance"], then: "none",
    before: { words: ["load", "work-?life", "life", "white", "colou?r", "tonal", "audio", "stereo", "sound", "trial", "class", "gender", "team", "power", "ecological",
      "nutritional", "hormonal", "chemical", "body", "keep", "keeps", "kept", "keeping", "lose", "loses", "losing", "lost", "strike", "strikes", "delicate", "right", "fine",
      "healthy", "perfect", "in", "off", "on", "to", "must", "should", "shall", "will", "would", "can", ["época", "de"], ["temporada", "de"], ["rebajas", "y"],
      ["lojas?", "de"], ["tiendas?", "de"], "em", "en"], chars: 20, edge: "letter" },
    after: { words: ["sheets?", "beams?", "boards?", "bikes?", "scales?", "tests?", "between", ["of", "power"],
      ["of", { optional: ["the"] }, ["evidence", "probabilit(?:y|ies)", "nature", "trade", "payments"]], ["de", ["verão", "verao", "inverno", "verano", "invierno"]]], chars: 30 } },
  // an Apple / Google Wallet pass
  { kind: "near", on: ["wallet"], then: "none", before: { words: ["apple", "google", "samsung"], chars: 10, edge: "letter" } },
  // tax credits; PT / ES end credits, photo credits, course (ECTS) credits, employment, tax and mortgage credits (loans)
  { kind: "near", on: ["credit"], then: "none", before: { words: ["tax", ["unidades", "de"]], chars: 14, edge: "letter" },
    after: { words: ["finais", "finales", "ects", "laborais", "laborales", "fiscais", "fiscales", "hipotecários", "hipotecarios",
      ["de", ["fotos?", "fotografia", "fotografía", "imagens?", "imagen", "imágenes", "cinema", "cine", "habitação", "carbono"]], ["à", "habitação"], ["do", "curso"], ["del", "curso"]], chars: 28 } },
  // a reservation about something, without reservation, a DHCP / IP / memory reservation, nature reserves, capital / legal reserves
  { kind: "near", on: ["reservation"], then: "none",
    before: { words: ["without", "dhcp", "ip", "memory", "address", "sem", "sin", ["fundos?", "de"], ["fondos?", "de"], "em"], chars: 16, edge: "letter" },
    after: { words: ["about", ["of", "rights"], "naturais", "natural", "naturales", "legal", "legais", "legales", "fiscais", "fiscales", "bancárias", "federais", "federales",
      ["de", ["capital", "memória", "memoria", "caixa", "água", "agua", "emergência", "emergencia", "divisas", "ouro", "oro", "mercado"]]], chars: 24 } },
  // the appointment of a director; PT marcação = markup too (linguagem de marcação, marcação HTML), agendamento = job scheduling too;
  // ES citas = quotations (citas bibliográficas, una cita textual, las citas de los autores) or dates (app de citas)
  { kind: "near", on: ["appointment"], then: "none",
    before: { words: [["linguagens?", "de"], ["lenguajes?", "de"], ["apps?", "de"], ["aplicaci[óo]n", "de"], ["sitios?", "de"], ["web", "de"], ["p[áa]ginas?", "de"]], chars: 24, edge: "letter" },
    after: { words: [["of", { optional: ["a", "an", "the", "new"] }, ["directors?", "board", "ceos?", "officers?", "members?", "managers?", "judges?", "committees?",
      "trustees?", "ministers?", "auditors?", "executors?", "guardians?", "chairs?", "representatives?"]], "html", "markdown", "xml", ["no", "mapa"],
      ["de", ["texto", "html", "markdown", "xml", "código", "codigo", "dados", "imagens", "pontos", "tarefas", "trabalhos", "jobs", "processos", "backups", "cópias", "copias",
        "scripts", "publicações", "posts", "e-?mails", "mensagens", "notificações", "relatórios", "execuções"]],
      ["de", { optional: ["los", "las", "el", "la", "un", "una"] }, ["autor(?:a|es|as)?", "escritor(?:a|es|as)?", "libros?", "textos?", "obras?", "fuentes?", "famosos?"]],
      "bibliográficas?", "bibliograficas?", "textual(?:es)?", "c[ée]lebres?", "literal(?:es)?", "famosas?"], chars: 28 } },
  // a seat belt, a car / child / toilet seat, the seat of government; PT job vacancies and heat waves (vagas de emprego, de calor);
  // ES a town's plazas
  { kind: "near", on: ["seat"], then: "none",
    before: { words: ["car", "child", "booster", "toilet", "back", "rear", "front", "driver's", "bike", "bicycle"], chars: 16, edge: "letter" },
    after: { words: ["belts?", "cushions?", "covers?", "heights?", "posts?", ["of", { optional: ["the"] }, ["government", "power", "parliament", "council", "empire"]],
      ["de", ["emprego", "trabalho", "calor", "frio", "estágio", "estagio", "toros"]], "mayor", "mayores", "públicas?", "publicas?"], chars: 24 } },
  // a UI / Vue / web component's slot (a Shadow DOM's too), a PCI / SIM / memory slot, a slot machine
  { kind: "near", on: ["slot"], then: "none",
    before: { words: ["vue", "ui", "named", "default", "scoped", "components?", "template", "card", "sim", "pci", "pcie", "expansion", "memory", "ram", "dimm", "drive",
      "shadow", "dom", "react", "svelte", "angular", "header", "footer", "sidebar", "layout", "toolbar", ["web", "components?"], ["shadow", "dom"]], chars: 20, edge: "letter" },
    after: { words: ["machines?", "props?", "content", "elements?", "names?", "attributes?"], chars: 14 } },
  // PT's old ID card (bilhete de identidade)
  { kind: "near", on: ["ticket"], then: "none", after: { words: [["de", "identidade"]], chars: 16 } },
  // a calendar / meeting invite; something that invites abuse; an invitation to tender
  { kind: "near", on: ["invite"], then: "none", before: { words: ["calendar", "meeting", "zoom"], chars: 12, edge: "letter" },
    after: { words: ["abuse", "trouble", "criticism", "comparisons?", "scrutiny", "attacks?", ["to", ["tender", "bid"]], ["for", "tenders?"],
      ["à", ["reflexão", "reflexao"]], ["ao", "debate"], ["para", { optional: ["a", "uma"] }, ["reunião", "reuniao"]], ["de", ["reunião", "reuniao", "reunión", "reunion", "calendário", "calendario"]],
      ["a", { optional: ["la"] }, ["reflexión", "reflexion"]]], chars: 28 } },
  // a sales / fishing / immigration quota (an export or import quota is a limit of the product: it counts)
  { kind: "near", on: ["quota"], then: "none", before: { words: ["sales", "fishing", "immigration"], chars: 14, edge: "letter" } },
  // git checkout, actions/checkout, checking out a branch
  { kind: "near", on: ["checkout"], then: "none", before: { words: ["git", "svn", "sparse", "actions/"], chars: 10, edge: "letter" },
    after: { words: [[{ optional: ["the", "a", "this", "that", "your"] }, ["branch(?:es)?", "repo", "repos", "repository", "repositories", "commit", "tag", "main", "master", "develop"]]], chars: 24 } },
  // the balance of payments; a withdrawal of consent (GDPR), withdrawal symptoms; mineral / fat deposits
  { kind: "near", on: ["payment"], then: "none",
    before: { words: [["balance", "of"], "mineral", "fat", "calcium", "oil", "gas", "gold", "sediment"], chars: 16, edge: "letter" },
    after: { words: ["symptoms?", ["of", { optional: ["the", "their", "his", "her", "a", "your", "my"] }, ["consent", "applications?", "offers?", "requests?", "candidac(?:y|ies)", "support", "troops"]],
      ["from", { optional: ["the"] }, ["eu", "market", "union", "race", "course", "study"]]], chars: 32 } },
  // free of charge, at no charge, a positive / negative charge, taking charge
  { kind: "near", on: ["charge"], then: "none",
    before: { words: [["free", "of"], ["at", "no"], "no", "without", "positive", "negative", "take", "takes", "took", "taking"], chars: 16, edge: "letter" } },
  // a newsletter / GraphQL / event / push subscription; pt-BR assinatura = a signature too (digital, a document's, a webhook's)
  { kind: "near", on: ["subscription"], then: "none",
    before: { words: ["newsletter", "e-?mail", "mailing", "graphql", "websocket", "rxjs", "observable", "events?", "topic", "push", "notifications?", "webhooks?",
      "calendar", "rss", "feed", ["verificar", "a"], ["validar", "a"], ["verifica", "a"], ["valida", "a"]], chars: 20, edge: "letter" },
    after: { words: [["to", { optional: ["the", "our", "a", "an"] }, ["newsletters?", "mailing", "topics?", "channels?", "events?", "feeds?", "updates", "notifications?", "alerts?", "blog"]],
      "digita(?:l|is)", "eletr[óô]nicas?", "criptogr[áa]ficas?", "hmac", ["d[aeo]s?", ["documentos?", "contratos?", "e-?mails?", "webhooks?", "mensagens?", "pedidos?",
        "ficheiros?", "arquivos?", "payloads?", "eventos?", "requisições", "newsletter"]], ["de", ["e-?mail", "email", "newsletter"]],
      ["al?", { optional: ["la"] }, ["boletín", "boletin", "newsletter", "canal"]]], chars: 32 } },
];
// One regex per language, a capture group per concept (CRITICAL_KINDS order), built on first use.
const CRITICAL_RE = new Map();
function criticalSignalRe(lang) {
  const l = lang === "pt" || lang === "es" ? lang : "en";
  if (!CRITICAL_RE.has(l)) {
    const alt = (k) => CRITICAL_SIGNALS.en[k] + (l === "en" || !CRITICAL_SIGNALS[l][k] ? "" : "|" + CRITICAL_SIGNALS[l][k]);
    CRITICAL_RE.set(l, new RegExp("(?<![\\p{L}\\p{N}_-])(?:" + CRITICAL_KINDS.map((k) => "(" + alt(k) + ")").join("|") + ")(?![\\p{L}\\p{N}_-])", "gu"));
  }
  return CRITICAL_RE.get(l);
}
let CRITICAL_CUE_FN = null;
const criticalCues = () => CRITICAL_CUE_FN ||
  (CRITICAL_CUE_FN = cueRules([...SIGNALS.tdd.cues.filter((r) => (r.on || []).some((w) => w === "credit" || w === "charge")), ...CRITICAL_CUES], "critical-flow"));
const CRITICAL_MAX_WORDS = 3;
// The critical-flow signals of a text (the user's) → [≤ 3 words, in order of appearance, one per concept]. A hit whose cue says
// "none" is an everyday sense. Linear: one pass of one regex, each cue a bounded window.
function criticalSignals(text, lang) {
  const cased = String(text || "");
  const lower = cased.toLowerCase();
  const hits = [];
  const re = criticalSignalRe(i18n.baseLang(lang));
  re.lastIndex = 0; // (matchAll starts at the regex's lastIndex)
  for (const m of lower.matchAll(re)) {
    hits.push({ start: m.index, end: m.index + m[0].length, kw: CRITICAL_KINDS[m.slice(1).findIndex((g) => g !== undefined)], word: m[0] });
  }
  RE_CRITICAL_PRODUCTS.lastIndex = 0;
  for (const m of cased.matchAll(RE_CRITICAL_PRODUCTS)) hits.push({ start: m.index, end: m.index + m[0].length, kw: "payment", word: m[0].toLowerCase() });
  hits.sort((a, b) => a.start - b.start);
  const cue = criticalCues();
  const seen = new Set(), out = [];
  for (const h of hits) {
    if (seen.has(h.kw) || cue(h, lower, cased, lang) === "none") continue;
    seen.add(h.kw);
    out.push(h.word.replace(/\s+/g, " "));
    if (out.length >= CRITICAL_MAX_WORDS) break;
  }
  return out;
}
// The answer: the race settled where it happens, in the database — or a duplicate made harmless. Multi-word phrases only (never a
// bare "unique" / "lock" / "atomic"), EN / PT / ES in any spec, read with code spans and fenced code kept (an `UPDATE … WHERE
// qty > 0` is the answer): a unique constraint / index, a conditional or atomic update checking the affected rows, a row lock
// (SELECT … FOR UPDATE), optimistic locking / a version column, a processed-events table keyed by the event id, an idempotency
// key — plus LOCKING_ANSWERS (idempotency, exactly-once, the isolation level, atomically…). Eventual consistency or at-least-once
// delivery alone settles no race.
const RE_CRITICAL_ANSWER = new RegExp("(?<![\\p{L}\\p{N}_])(?:" + [
  "unique[\\s_-]+(?:constraints?|index(?:es)?|indices|keys?)", "uniqueness[\\s-]+constraints?", "on[\\s-]+conflict[\\s-]+do", "on[\\s-]+duplicate[\\s-]+key",
  "(?:conditional|atomic|guarded)[\\s-]+(?:updates?|decrements?|increments?|writes?|inserts?|deletes?|operations?)", "affected[\\s_-]+rows?", "rows?[\\s_-]+affected", "rowcount",
  "select\\b[^;\\n]{0,120}?\\bfor[\\s-]+(?:no[\\s-]+key[\\s-]+)?update", "update\\s+[\\p{L}\\p{N}_.\"`]+\\s+set\\b[^;\\n]{0,160}?\\bwhere",
  "row[\\s-]+(?:level[\\s-]+)?lock(?:s|ing)?", "lock(?:s|ed|ing)?[\\s-]+(?:the|each|that)[\\s-]+rows?", "advisory[\\s-]+locks?",
  "version[\\s_-]+(?:columns?|fields?|checks?)", "row[\\s_-]?version", "if-match", "processed[\\s_-]+(?:events?|webhooks?|messages?)",
  "restri[çc][ãa]o[\\s-]+(?:de[\\s-]+)?unicidade", "restri[çc][ãa]o[\\s-]+[úu]nica", "[íi]ndices?[\\s-]+[úu]nicos?", "chaves?[\\s-]+[úu]nicas?",
  "atualiza[çc][ãa]o[\\s-]+(?:at[óo]mica|condicional)", "(?:decremento|incremento|escrita|opera[çc][ãa]o)[\\s-]+at[óo]mic[oa]", "linhas[\\s-]+afetadas",
  "bloqueio[\\s-]+(?:de[\\s-]+|da[\\s-]+)?linhas?", "trava[\\s-]+(?:otimista|pessimista)", "coluna[\\s-]+de[\\s-]+vers[ãa]o", "eventos[\\s-]+processados", "desduplic\\p{L}*",
  "restricci[óo]n[\\s-]+(?:de[\\s-]+)?unicidad", "restricci[óo]n[\\s-]+[úu]nica", "claves?[\\s-]+[úu]nicas?",
  "actualizaci[óo]n[\\s-]+(?:at[óo]mica|condicional)", "(?:decremento|incremento|escritura|operaci[óo]n)[\\s-]+at[óo]mic[oa]", "filas[\\s-]+afectadas",
  "bloqueo[\\s-]+(?:de[\\s-]+|por[\\s-]+)?filas?", "columna[\\s-]+de[\\s-]+versi[óo]n", "eventos[\\s-]+procesados",
  ...LOCKING_ANSWERS,
].join("|") + ")(?![\\p{L}\\p{N}_])", "iu");
// A design section that answers it in its own words — "None: this feature only reads the balance" counts (a filled section,
// designWeighState with min 0); found by weighSection like the weigh sections.
const CRITICAL_FLOWS_SYN = ["critical flows", "critical flow", "concurrency", "concurrency & idempotency", "concurrency and idempotency", "race conditions",
  "fluxos críticos", "fluxos criticos", "fluxo crítico", "fluxo critico", "concorrência", "concorrencia", "condições de corrida", "condicoes de corrida",
  "flujos críticos", "flujos criticos", "flujo crítico", "flujo critico", "concurrencia", "condiciones de carrera"];
// A requirements / design text without its Out of Scope section(s): what the feature does NOT do names no flow of its own
// ("## Out of Scope — Refunds"). The headings are the ONE heading reader's (headingEntries: linear, never in a fence or a comment).
function withoutOutOfScope(text) {
  const lines = String(text || "").split(/\r?\n/);
  const drop = new Uint8Array(lines.length);
  // ONE pass over the headings: an open Out of Scope section closes at the next heading of its level or above (no two overlap)
  let open = null; // { from, level } of the Out of Scope section being dropped
  for (const h of headingEntries(lines)) {
    if (open && h.level <= open.level) { drop.fill(1, open.from, h.i); open = null; }
    if (!open && RE_OUT_OF_SCOPE.test(h.text.slice(0, 200))) open = { from: h.i, level: h.level };
  }
  if (open) drop.fill(1, open.from, lines.length);
  return lines.filter((l, i) => !drop[i]).join("\n");
}
// The track sections that own the critical-flow question (one question bank): +dist's Concurrency, +api's Pagination,
// Idempotency & Concurrency. Both are tier "extended" — a size S scaffold leaves them out (scaffold.js sizedTrackSections), and
// then nothing asks the question: the detector runs, unless the design holds that section anyway. → is the question owned?
const CRITICAL_OWNERS = [["dist", "Concurrency"], ["api", "Pagination, Idempotency & Concurrency"]];
function criticalOwned(tracks, size, design) {
  return CRITICAL_OWNERS.some(([tr, name]) => {
    const sec = tracks.includes(tr) ? (trackSectionTable(tr) || []).find((s) => s.name === name) : null;
    if (!sec) return false;
    if (!(size === "s" && sec.tier === "extended")) return true; // scaffolded at this size
    return extractSection(design || "", sec.syn, trackMarker(tr), sec.loose) != null;
  });
}
// The critical flows of a feature → null when not asked (a bugfix, a spike, a change; a track section that owns the question —
// +dist's Concurrency, +api's Pagination, Idempotency & Concurrency — scaffolded at the feature's size or present in its design:
// one question bank, criticalOwned), else { signals: [≤ 3 words] — none: no critical flow —, answered: "answer" (a
// RE_CRITICAL_ANSWER phrase anywhere in the user's text of requirements.md / design.md) · "section" (a written Critical flows /
// Concurrency section in the design) · false, user — the user's text the signals came from }. texts: { reqs, design, size } — the
// raw files (design: the ACTIVE design for the section) and the feature's size (featureSize: null when unsized).
function criticalFlowState(projectDir, tracks, kind, lang, texts) {
  if ((kind || "feature") !== "feature" || criticalOwned(tracks, texts.size, texts.design)) return null;
  const lng = normalizeLang(lang || "en");
  const reqs = withoutOutOfScope(texts.reqs), design = withoutOutOfScope(texts.design);
  // a cheap pre-check on the raw text: most features name no flow — the template lines are never built for them
  const re = criticalSignalRe(i18n.baseLang(lng));
  const raw = reqs + "\n" + design;
  re.lastIndex = 0;
  const any = re.test(raw.toLowerCase());
  re.lastIndex = 0;
  RE_CRITICAL_PRODUCTS.lastIndex = 0;
  if (!any && !RE_CRITICAL_PRODUCTS.test(raw)) return { signals: [], answered: false, user: "" };
  RE_CRITICAL_PRODUCTS.lastIndex = 0;
  const sets = specTemplateSets(projectDir, lng);
  const user = userSpecText(reqs, tracks, sets) + "\n" + userSpecText(design, tracks, sets);
  const signals = criticalSignals(user, lng);
  if (!signals.length) return { signals, answered: false, user };
  const withCode = userSpecText(reqs, tracks, sets, { code: true }) + "\n" + userSpecText(design, tracks, sets, { code: true });
  const answered = RE_CRITICAL_ANSWER.test(withCode) ? "answer"
    : designWeighState(activeDesign(design, tracks), CRITICAL_FLOWS_SYN, 0).status === "filled" ? "section" : false;
  return { signals, answered, user };
}
// clarify's nudge → { code: "critical-flow-unstated", signals } | null (stable).
function criticalFlowNudge(projectDir, dir, reqs, tracks, kind, lang) {
  const st = criticalFlowState(projectDir, tracks, kind, lang, { reqs, design: readIfExists(path.join(dir, "design.md")) || "", size: featureSize(dir) });
  return st && st.signals.length && !st.answered ? { code: "critical-flow-unstated", signals: st.signals } : null;
}
// The test plan of a critical flow: a row (a line holding a T-ID) for the same request twice / at once, and — when the spec is about
// users' own data or permissions — one for another user's access. EN / PT / ES. Only a row's DESCRIPTION is read (planCellsOf: its
// column found by the table's header as the scaffold writes it — never the File, Covers, Layer, Kind or Test ID), and only the
// user's words of it: a description that IS a template row's (planTemplateCells — the built-in plan, a track pack's rows, the
// project's templates, filled with the values the scaffold filled in) is the template's; an edited one is the user's.
const RE_PLAN_ROW = /(?<![\p{L}\p{N}_-])T-\d+(?!\d)/u;
// The same request again — a retried / redelivered / replayed webhook, event, message, callback or payment (the thing received or
// charged again), two requests or an action at the same time — never a bare retry (a Retry / Resubmit button, notifications retried
// after a failure) nor a repeated password / e-mail / confirmation field or a repeated (form) field. "At the same time" counts:
//   · after a QUANTITY — a number word, a digit, both / ambos / ambas — followed within three words by an action verb (two admins
//     approve, 2 pods process, both tabs submit) or right away by an actor or a request (two buyers, 3 requests). Never a quantity
//     of UI or structural parts or of a unit (2 columns, both forms, two filters, 3 steps, the 2 MB upload — the noun right after the
//     number or one word later), never a step / phase / item number ("step 2 the user …"), never the digits of a time or a decimal
//     (10:00, 1.5), never an ordinal (2nd);
//   · after an action in an unambiguous verb form a few words before it (redeemed by Alice and Bob, envían el pago) — a form that is
//     also a noun ("the click", "the reservation", "la compra", "o resgate") counts only after a quantity;
//   · right after a plural request noun (requests / clicks … at the same time);
//   · or first, then a quantity as above ("at the same time, two users redeem …").
// Never on its own ("the list and the badge render at the same time"): the verbs are actions — never render / show / load / update
// / see. One rule per language, each with its own words and phrase: PT "dos" is "of the", never ES's two.
const W_ = "[\\s-]+[\\p{L}\\p{N}'’]+"; // one more word
const UNITS = "[kmgt]i?b|bytes?|ms|s|secs?|seconds?|mins?|minutes?|h|hrs?|hours?|days?|weeks?|px|am|pm|%";
// (the quantity is matched once per branch; the step lookbehind is bounded — an unbounded [\s-]* read backwards over a run of
// hyphens made every position quadratic)
const atOnce = ({ notCount, quant, parts, actors, acts, txActs, nouns, phrase }) => {
  const counted = "(?<!(?:" + notCount + ")[\\s-]{0,3})(?<!\\p{N}[.,:])" + quant +
    "(?!(?:" + W_ + ")?[\\s-]+(?:" + parts + "|" + UNITS + ")(?![\\p{L}\\p{N}]))" +
    "(?:(?:" + W_ + "){0,3}?[\\s-]+(?:" + acts + "|" + txActs + ")|(?:" + W_ + ")?[\\s-]+" + actors + ")";
  return "(?:(?:" + counted + "(?:" + W_ + "){0,6}?|" + txActs + "(?:" + W_ + "){0,6}?|" + nouns + "(?:" + W_ + "){0,2}?)[\\s-]+" + phrase +
    "|" + phrase + "[\\s,;:–—-]+" + counted + ")";
};
const AT_ONCE_EN = atOnce({
  notCount: "step|phase|stage|part|item|row|line|page|section|figure|table|version|level|round|#",
  quant: "(?:two|three|both|several|multiple|\\p{N}+)",
  parts: "columns?|rows?|forms?|fields?|filters?|panels?|panes?|buttons?|cards?|widgets?|sections?|pages?|screens?|views?|modals?|" +
    "dialogs?|charts?|graphs?|tables?|lists?|menus?|links?|icons?|badges?|labels?|images?|banners?|toasts?|headers?|footers?|" +
    "sidebars?|components?|elements?|layouts?|cells?|tiles?|animations?|spinners?|steps?|phases?|stages?|parts?|items?|lines?",
  actors: "(?:requests?|calls?|clicks?|submissions?|orders?|payments?|bookings?|redemptions?|webhooks?|events?|buyers?|users?|customers?|" +
    "clients?|people|persons|members?|accounts?|admins?|administrators?|operators?|agents?|drivers?|cashiers?|tabs?|sessions?|browsers?|" +
    "devices?|threads?|workers?|processes|instances?|replicas?|pods?|nodes?|servers?|checkouts?|transactions?|jobs?|consumers?|carts?)",
  acts: "(?:approv(?:e|es|ed|ing)|accept(?:s|ed|ing)?|consum(?:e|es|ed|ing)|process(?:es|ed|ing)?|handl(?:e|es|ed|ing)|claim(?:s|ed|ing)?|" +
    "edit(?:s|ed|ing)?|writ(?:e|es|ing)|wrote|sav(?:e|es|ed|ing)|modif(?:y|ies|ied|ying)|delet(?:e|es|ed|ing)|cancel(?:s|led|ed|ling|ing)?|" +
    "refund(?:s|ed|ing)?|appl(?:y|ies|ied|ying)|increment(?:s|ed|ing)?|debit(?:s|ed|ing)?|redeem\\p{L}*|submit\\p{L}*|buy(?:s|ing)?|" +
    "book(?:s|ed|ing)?|click(?:s|ed|ing)?|press(?:es|ed|ing)?|post(?:s|ed|ing)?|send(?:s|ing)?|sent|charg(?:e|es|ed|ing)|reserv\\p{L}*|" +
    "transfer(?:s|red|ring)?|withdr(?:aw|aws|awing|awn|ew)|order(?:s|ed|ing)?|decrement\\p{L}*)",
  txActs: "(?:redeem(?:s|ed|ing)|pay(?:s|ing)?|paid|submit(?:s|ted|ting)|bought|buying|decrement(?:s|ed|ing)|reserv(?:es|ed|ing)|" +
    "charged|charging|withdr(?:aws|awing|awn|ew)|transfer(?:red|ring)|ordered|ordering|booked|clicked|pressed)",
  nouns: "(?:requests|calls|clicks|submissions|webhooks|redemptions)",
  phrase: "at[\\s-]+the[\\s-]+same[\\s-]+time",
});
const AT_ONCE_PT = atOnce({
  notCount: "passo|fase|etapa|parte|ponto|item|linha|p[áa]gina|sec[çc][ãa]o|se[çc][ãa]o|tabela|figura|vers[ãa]o|n[ií]vel|ronda|#",
  quant: "(?:dois|duas|tr[êe]s|ambos|ambas|v[áa]ri[oa]s|\\p{N}+)",
  parts: "colunas?|linhas?|formul[áa]rios?|campos?|filtros?|pain[ée]is|painel|bot[õo]es|bot[ãa]o|cart[õo]es|cart[ãa]o|widgets?|" +
    "sec[çc][õo]es|se[çc][õo]es|p[áa]ginas?|ecr[ãa]s?|telas?|janelas?|modais|modal|di[áa]logos?|gr[áa]ficos?|tabelas?|listas?|menus?|" +
    "liga[çc][õo]es|links?|[íi]cones?|etiquetas?|imagens?|componentes?|elementos?|c[ée]lulas?|passos?|fases?|etapas?|partes?|itens|" +
    "item|segundos?|minutos?|horas?|dias?|semanas?",
  actors: "(?:pedidos|requisi[çc][õo]es|chamadas|cliques|encomendas|pagamentos|reservas|resgates|compradores|utilizadores|usu[áa]rios|" +
    "clientes|pessoas|membros|contas|administradores|operadores|agentes|motoristas|condutores|estafetas|separadores|abas|sess[õo]es|" +
    "dispositivos|processos|threads|workers|inst[âa]ncias|r[ée]plicas|pods|servidores|webhooks|eventos|compras|transa[çc][õo]es)",
  acts: "(?:aprov(?:a|am|ar|ou|aram)|aceit(?:a|am|ar|ou|aram)|consom(?:e|em)|consum(?:ir|iu|iram)|process(?:a|am|ar|ou|aram)|" +
    "edit(?:a|am|ar|ou|aram)|grav(?:a|am|ar|ou|aram)|guard(?:a|am|ar|ou|aram)|apag(?:a|am|ar|ou|aram)|elimin(?:a|am|ar|ou|aram)|" +
    "cancel(?:a|am|ar|ou|aram)|reembols\\p{L}*|aplic(?:a|am|ar|ou|aram)|levant(?:a|am|ar|ou|aram)|transfer(?:e|em|ir|iu|iram)|" +
    "reclam(?:a|am|ar|ou|aram)|increment\\p{L}*|resgat\\p{L}*|submet\\p{L}*|reserv(?:a|am|ar|ou|aram)|compr(?:a|am|ar|ou|aram)|" +
    "decrement\\p{L}*)",
  txActs: "(?:resgat(?:a|am|ar|ou|aram|ad[oa]s?)|pag(?:a|am|ar|ou|aram)|submet(?:e|em|er|eu|eram|id[oa]s?)|reserv(?:am|ou|aram|ad[oa]s?)|" +
    "compr(?:am|ou|aram|ad[oa]s?)|envi(?:a|am|ar|ou|aram)|clic(?:a|am|ar|ou|aram)|debit\\p{L}*|decrement(?:a|am|ar|ou|aram))",
  nouns: "(?:pedidos|requisi[çc][õo]es|chamadas|cliques|webhooks)",
  phrase: "ao[\\s-]+mesmo[\\s-]+tempo",
});
const AT_ONCE_ES = atOnce({
  notCount: "paso|fase|etapa|parte|punto|[íi]tem|l[íi]nea|p[áa]gina|secci[óo]n|tabla|figura|versi[óo]n|nivel|ronda|#",
  quant: "(?:dos|tres|ambos|ambas|varios|varias|\\p{N}+)",
  parts: "columnas?|filas?|formularios?|campos?|filtros?|paneles|panel|botones|bot[óo]n|tarjetas?|widgets?|secciones|secci[óo]n|" +
    "p[áa]ginas?|pantallas?|ventanas?|modales|modal|di[áa]logos?|gr[áa]ficos?|tablas?|listas?|men[úu]s?|enlaces?|[íi]conos?|" +
    "etiquetas?|im[áa]genes|imagen|componentes?|elementos?|celdas?|pasos?|fases?|etapas?|partes?|[íi]tems?|segundos?|minutos?|" +
    "horas?|d[íi]as?|semanas?",
  actors: "(?:peticiones|solicitudes|llamadas|clics|pedidos|compras|pagos|reservas|canjes|compradores|usuarios|clientes|personas|miembros|" +
    "cuentas|administradores|operadores|agentes|conductores|repartidores|cajeros|pestañas|sesiones|dispositivos|procesos|hilos|workers|" +
    "instancias|r[ée]plicas|pods|nodos|servidores|webhooks|eventos|transacciones)",
  acts: "(?:aprueb(?:a|an)|aprob(?:ar|ó|aron)|acept(?:a|an|ar|ó|aron)|consum(?:e|en|ir|ió|ieron)|proces(?:a|an|ar|ó|aron)|" +
    "edit(?:a|an|ar|ó|aron)|guard(?:a|an|ar|ó|aron)|borr(?:a|an|ar|ó|aron)|elimin(?:a|an|ar|ó|aron)|cancel(?:a|an|ar|ó|aron)|" +
    "reembols\\p{L}*|aplic(?:a|an|ar|ó|aron)|retir(?:a|an|ar|ó|aron)|transfier(?:e|en)|transfer(?:ir|ió|ieron)|reclam(?:a|an|ar|ó|aron)|" +
    "increment\\p{L}*|canje\\p{L}*|compr(?:a|an|ar|ó|aron)|reserv(?:a|an|ar|ó|aron)|clic\\p{L}*|cliquea\\p{L}*|decrement\\p{L}*)",
  txActs: "(?:canje(?:a|an|ó|aron|ad[oa]s?)|pag(?:a|an|ar|ó|aron)|env[ií](?:a|an|ar|ó|aron)|compr(?:an|ó|aron|ad[oa]s?)|" +
    "reserv(?:an|ó|aron|ad[oa]s?)|descuent(?:a|an)|decrement(?:a|an|ó|aron)|cobr(?:a|an|ar|ó|aron))",
  nouns: "(?:peticiones|solicitudes|llamadas|clics|webhooks)",
  phrase: "(?:al[\\s-]+mismo[\\s-]+tiempo|a[\\s-]+la[\\s-]+vez)",
});
const CF_RECEIVED = "(?:webhooks?|events?|messages?|callbacks?|payments?|eventos?|mensage(?:m|ns)|mensajes?|pagamentos?|pagos?)";
const RE_REPETITION_ROW = new RegExp("(?<![\\p{L}\\p{N}_])(?:" + [
  "twice", "two[\\s-]+times", "(?:two|both)(?:[\\s-]+[\\p{L}\\p{N}]+){0,2}?[\\s-]+at[\\s-]+once", "double[\\s-]+(?:submit\\p{L}*|clicks?|requests?|charges?|bookings?|spend\\p{L}*|redemptions?|deliver\\p{L}*)",
  "duplicat\\p{L}*", "repeated(?![\\s-]+(?:password|e-?mail|confirmation|fields?|inputs?)(?![\\p{L}]))", "again[\\s-]+with[\\s-]+the[\\s-]+same",
  AT_ONCE_EN, "(?:in[\\s-]+)?the[\\s-]+same[\\s-]+millisecond",
  "identical[\\s-]+(?:requests?|calls?|events?|webhooks?|submissions?)", "replay\\p{L}*", "redeliver\\p{L}*", "resubmi(?:tted|tting|ts|ssions?)", "re-?sent",
  // a provider's retry of the thing we RECEIVE (or charge) is a redelivery, after a failure or not
  CF_RECEIVED + "[\\s-]+(?:(?:is|are|was|were|gets?|got|being)[\\s-]+)?retried", "retried[\\s-]+" + CF_RECEIVED,
  "simultaneous\\p{L}*", "concurrent\\p{L}*", "in[\\s-]+parallel", "parallel[\\s-]+requests?", "race[\\s-]+conditions?", "promise\\.all",
  // PT / ES repetido(a): a request again — never a password / e-mail / confirmation field (senha repetida, la contraseña repetida)
  "duas[\\s-]+vezes", "duplicad\\p{L}*", "reenviad\\p{L}*",
  "(?<!(?:senha|palavra-passe|e-?mail|confirma[çc][ãa]o|campo|contraseña|correo|confirmaci[óo]n)[\\s-]+)repetid\\p{L}*",
  "em[\\s-]+simult[âa]neo", "simult[âa]ne\\p{L}*", "concorrent\\p{L}*", "em[\\s-]+paralelo", AT_ONCE_PT,
  "no[\\s-]+mesmo[\\s-]+milissegundo", "pedidos[\\s-]+id[êe]nticos", "(?:de[\\s-]+novo|novamente|outra[\\s-]+vez)[\\s-]+com[\\s-]+(?:o[\\s-]+mesmo|a[\\s-]+mesma)",
  "com[\\s-]+(?:o[\\s-]+mesmo|a[\\s-]+mesma)[\\s-]+(?:chave|idempotency-key|pedido|evento|webhook|mensagem|requisi[çc][ãa]o)",
  "dos[\\s-]+veces", "simult[áa]ne\\p{L}*", "concurrentes?", "en[\\s-]+paralelo", AT_ONCE_ES,
  "en[\\s-]+el[\\s-]+mismo[\\s-]+milisegundo",
  "peticiones[\\s-]+id[ée]nticas", "(?:de[\\s-]+nuevo|otra[\\s-]+vez)[\\s-]+con[\\s-]+(?:el|la)[\\s-]+mism[oa]",
  "con[\\s-]+(?:el[\\s-]+mismo|la[\\s-]+misma)[\\s-]+(?:clave|idempotency-key|petici[óo]n|evento|webhook|mensaje|solicitud)",
].join("|") + ")(?![\\p{L}\\p{N}_])", "iu");
// A description folded for the template comparison: lower case, emphasis (** __ _x_ `x`) out, blanks folded, a final period dropped.
const planFold = (s) => String(s).toLowerCase().replace(/[*`]/g, "").replace(/(?<![\p{L}\p{N}])_+|_+(?![\p{L}\p{N}])/gu, "")
  .replace(/\s+/g, " ").trim().replace(/\.+$/, "");
// A table row's cells as written (a "\|" is a pipe inside a cell); a separator row's cells are dashes (cell by cell: linear).
const planRawCells = (line) => line.trim().replace(/^\|/, "").replace(/(?<!\\)\|$/, "").split(/(?<!\\)\|/);
const isPlanSep = (l) => /^\s*\|/.test(l) && l.includes("-") && planRawCells(l).every((c) => /^\s*:?-+:?\s*$/.test(c));
// The Description column's header as the scaffold writes it, in every language (folded) — built once.
let PLAN_DESC_HEADERS = null;
function planDescHeaders() {
  if (!PLAN_DESC_HEADERS) {
    PLAN_DESC_HEADERS = new Set();
    for (const lg of i18n.LANGS) {
      let lines = [];
      try { lines = i18n.testPlan("x", lg, ["core", "tdd"]).split("\n"); } catch { /* a builder's trouble never breaks the check */ }
      const k = lines.findIndex((x, i) => /^\s*\|/.test(x) && isPlanSep(lines[i + 1] || ""));
      if (k >= 0 && planRawCells(lines[k])[3]) PLAN_DESC_HEADERS.add(planFold(planRawCells(lines[k])[3]));
    }
  }
  return PLAN_DESC_HEADERS;
}
// The ID cells a table without a recognised header never reads (a T-ID, an AC list).
const RE_PLAN_ID_G = /(?<![\p{L}\p{N}_-])(?:T-\d+|(?:US-\d+\.)?AC-\d+|SC-\d+|EC-\d+|NFR-\d+)(?!\d)/giu;
// A plan (or a template) → the cells that may answer, as written: each table row's Description cell — its column named by the
// table's header (planDescHeaders) — else, in a table without that header, the row's cells but its IDs; a list row (- T-05 …)
// whole. rowTest: which data rows count (a plan's: those holding a T-ID; a template's: every one — its IDs are {{t1}} …).
function planCellsOf(text, rowTest = (l) => RE_PLAN_ROW.test(l)) {
  const lines = stripFencedCode(stripHtmlComments(String(text || ""))).split(/\r?\n/);
  const heads = planDescHeaders();
  const out = [];
  let col = null; // the current table's Description column (-1: none); null: not in a table
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i].slice(0, 4000);
    if (!/^\s*\|/.test(l)) {
      col = null;
      if (RE_PLAN_ROW.test(l)) out.push(l.replace(/^\s*(?:[-*+]|\d+[.)])\s+/, ""));
      continue;
    }
    if (isPlanSep(l)) continue;
    if (col === null) {
      const header = isPlanSep(lines[i + 1] || "");
      col = header ? planRawCells(l).findIndex((c) => heads.has(planFold(c))) : -1;
      if (header) continue;
    }
    if (!rowTest(l)) continue;
    const cells = planRawCells(l);
    if (col >= 0) { if (cells[col] != null) out.push(cells[col]); continue; }
    for (const c of cells) if (/\p{L}{3}/u.test(c.replace(RE_PLAN_ID_G, " "))) out.push(c);
  }
  return out;
}
// The values a scaffold filled in for this feature, as it rendered them — { name, slug, summary, tracks, lang, date } (the ones known).
// The name is stored nowhere: it is the title of one of the feature's artifacts that slugifies to the feature's folder (the folder IS
// the slug of the name the scaffold rendered), else the slug's words; the summary, requirements.md's Summary as written there.
// f: { dir, slug, tracks, createdAt }.
const PLAN_NAME_FILES = ["requirements.md", "design.md", "test-plan.md", "tasks.md"];
function planFeatureValues(f, lang) {
  if (!f || !f.slug) return {};
  const vals = { slug: f.slug, tracks: trackLabel(f.tracks || ["core"]), lang: normalizeLang(lang || "en") };
  if (f.createdAt) vals.date = dayOf(f.createdAt);
  for (const file of PLAN_NAME_FILES) {
    const h = /^#[ \t]+([^\n]{1,300})$/m.exec(readIfExists(path.join(f.dir, file)) || "");
    if (!h) continue;
    const t = h[1].trim(), at = t.indexOf(": ");
    const named = [at >= 0 ? t.slice(at + 2).trim() : null, t].find((c) => c && slugify(c) === f.slug);
    if (named) { vals.name = named; break; }
  }
  if (vals.name == null) vals.name = f.slug.replace(/-/g, " ");
  const sum = extractSection(readIfExists(path.join(f.dir, "requirements.md")) || "", ["summary", "resumo", "resumen"]);
  const first = String(sum || "").split(/\r?\n/).map((x) => x.trim()).find(Boolean);
  if (first) vals.summary = first;
  return vals;
}
// {{variables}} filled with the values the scaffold knew (vals: lower-case keys); the others — per row: {{acs}}, {{t1}} … — kept.
const planFill = (s, vals) => String(s).replace(/\{\{\s*([A-Za-z_][\w-]*)\s*\}\}/g, (m, k) => (Object.prototype.hasOwnProperty.call(vals, k.toLowerCase()) ? vals[k.toLowerCase()] : m));
// The template descriptions, folded → { exact: Set, wild: [{ segs, lit }] }: the built-in plan of every track in English and the
// feature's language (pt-BR: derived — read once per language), every track pack's test-plan rows (their {{title}} / {{marker}}
// and the feature's values filled in), the project's own test-plan templates (the feature's values filled in). A slot ("[…]",
// tested on the cell as written) is no template text, nor a cell with fewer than three letters in a row outside its variables. A
// cell still holding a per-row {{variable}} is a glossary pattern (glossPatternSegs, matched by the LINEAR glossSpans — never a
// regex built from template text), kept only with ≥ 4 literal characters (the glossary's rule) and literal text at its start or
// its end — "{{acs}} with {{t1}}" would cut any "with" out of a real row.
const RE_PLAN_VAR_G = /\{\{[^{}\n]{1,40}\}\}/g;
const PLAN_BUILTIN_CELLS = new Map();
function planTemplateCells(projectDir, lang, feature) {
  const l = normalizeLang(lang || "en");
  const vals = planFeatureValues(feature, l);
  const out = { exact: new Set(), wild: [] };
  const add = (raw, v) => {
    if (/^\s*\[/.test(raw)) return;
    const cell = planFold(planFill(raw, v));
    if (!/\p{L}{3}/u.test(cell.replace(RE_PLAN_VAR_G, " "))) return;
    const pt = cell.includes("{{") ? glossPatternSegs(cell) : null;
    if (!pt || pt.segs.length === 1) { out.exact.add(cell); return; }
    const sg = pt.segs, lit = sg.join("").length;
    if (lit >= 4 && (sg[0] || sg[sg.length - 1])) out.wild.push({ segs: sg, lit });
  };
  if (!PLAN_BUILTIN_CELLS.has(l)) {
    const cells = new Set();
    for (const lg of new Set(["en", l])) {
      let t = "";
      try { t = i18n.testPlan("x", lg, ["core", ...OPTIONAL_TRACKS]); } catch { /* a builder's trouble never breaks the check */ }
      planCellsOf(t).forEach((c) => cells.add(c));
    }
    PLAN_BUILTIN_CELLS.set(l, [...cells]);
  }
  PLAN_BUILTIN_CELLS.get(l).forEach((c) => add(c, vals));
  for (const tr of packTracks()) {
    const p = packOf(tr), f = p ? packFragment(p, "test-plan.md", l) : null;
    if (!f) continue;
    const pv = Object.assign({}, vals, { title: packTitle(p, l), marker: p.marker }); // as packTestRowsBlock writes the rows
    f.rows.forEach((r) => add(r.cells[3] || "", pv)); // (Test ID | Layer | Kind | Description | Covers | File — packTableRows)
  }
  for (const f of projectDir ? templateFileList(projectDir) : []) {
    if (f.key === "test-plan") planCellsOf(readTemplateFile(f.abs, projectDir) || "", () => true).forEach((c) => add(c, vals));
  }
  return out;
}
const RE_OWN_DATA = new RegExp("(?<![\\p{L}\\p{N}_])(?:" + [
  "(?:my|their|his|her|your)[\\s-]+own", "(?<!product[\\s-])owners?", "owned[\\s-]+by", "ownership", "another[\\s-]+user", "other[\\s-]+users", "someone[\\s-]+else'?s?",
  "tenants?", "permissions?", "access[\\s-]+control", "only[\\s-]+the[\\s-]+(?:user|customer|owner|author|creator|account[\\s-]+holder)",
  "(?:sees?|views?|access(?:es)?|reads?|edits?|updates?|cancels?|deletes?|lists?|manages?|changes?)[\\s-]+(?:only[\\s-]+)?(?:their|his|her|your)",
  "(?:seus?|suas?)[\\s-]+pr[óo]pri[oa]s?", "pr[óo]pri[oa]s?[\\s-]+(?:dados|contas?|reservas|encomendas|pedidos|saldo|carteira|perfil)", "donos?", "propriet[áa]ri[oa]s?",
  "propietari[oa]s?",
  "outros?[\\s-]+(?:utilizador(?:es)?|usu[áa]rios?)", "inquilinos?", "permiss[õo]es", "control[eo][\\s-]+de[\\s-]+acesso",
  "(?:apenas|s[óo])[\\s-]+o[\\s-]+(?:utilizador|usu[áa]rio|cliente|dono|autor)",
  "(?:sus?|tus?)[\\s-]+propi[oa]s?", "propi[oa]s?[\\s-]+(?:datos|cuentas?|reservas|pedidos|saldo|perfil)", "due[ñn]os?", "otros?[\\s-]+usuarios?", "permisos",
  "control[\\s-]+de[\\s-]+acceso", "s[óo]lo[\\s-]+el[\\s-]+(?:usuario|cliente|due[ñn]o|autor)",
].join("|") + ")(?![\\p{L}\\p{N}_])", "iu");
const RE_OTHER_USER_ROW = new RegExp("(?<![\\p{L}\\p{N}_])(?:" + [
  "another[\\s-]+(?:user|customer|account|tenant|member|buyer|seller|organi[sz]ation|team)", "other[\\s-]+(?:users?|customers?|accounts?|tenants?|members?|organi[sz]ations?|teams?)",
  "someone[\\s-]+else", "not[\\s-]+(?:the[\\s-]+)?owner", "non-?owners?", "(?:user|tenant|account|customer)[\\s-]+[b-z](?![\\p{L}\\p{N}])", "forbidden", "(?<!\\d)403",
  "unauthori[sz]ed", "cross-?tenant",
  "outr[oa]s?[\\s-]+(?:utilizador|usu[áa]rio|cliente|conta|inquilino|membro|organiza[çc][ãa]o|equipa|equipe)\\p{L}*", "de[\\s-]+outrem",
  "n[ãa]o[\\s-]+(?:é[\\s-]+)?(?:o[\\s-]+)?(?:dono|propriet[áa]rio)", "(?:utilizador|usu[áa]rio|cliente|conta)[\\s-]+[b-z](?![\\p{L}\\p{N}])", "proibid[oa]", "n[ãa]o[\\s-]+autorizad[oa]",
  "otr[oa]s?[\\s-]+(?:usuari[oa]|cliente|cuenta|inquilino|miembro|organizaci[óo]n|equipo)\\p{L}*", "no[\\s-]+(?:es[\\s-]+)?(?:el[\\s-]+)?(?:due[ñn]o|propietario)",
  "(?:usuario|cliente|cuenta)[\\s-]+[b-z](?![\\p{L}\\p{N}])", "prohibid[oa]", "no[\\s-]+autorizad[oa]",
].join("|") + ")(?![\\p{L}\\p{N}_])", "iu");
// The rows the test plan of a critical flow lacks → ["repetition"?, "other-user"?] (none: complete). plan: test-plan.md's text;
// each row read as its cells minus the ones that EQUAL a template row's cell (the user's words only — an edited cell is theirs).
// A cell's own text: "" when it equals a template cell; a template pattern's filled-in values when one matches (the one with the
// most literal text, glossUserParts' choice — "the order is submitted twice for {{name}}" leaves the name; "{{name}} for {{acs}}"
// leaves both sides); else the cell.
function planCellOwn(tpl, c) {
  if (tpl.exact.has(c)) return "";
  let best = null;
  for (const p of tpl.wild) {
    if (best && p.lit <= best.lit) continue;
    const spans = glossSpans(p.segs, c);
    if (spans) best = { lit: p.lit, spans };
  }
  return best ? best.spans.join(" ") : c;
}
function criticalPlanGaps(state, plan, lang, projectDir, feature) {
  const tpl = planTemplateCells(projectDir, lang, feature);
  const rows = planCellsOf(plan).map((c) => planCellOwn(tpl, planFold(c))).filter(Boolean).join("\n");
  const gaps = [];
  if (!RE_REPETITION_ROW.test(rows)) gaps.push("repetition");
  if (RE_OWN_DATA.test(state.user) && !RE_OTHER_USER_ROW.test(rows)) gaps.push("other-user");
  return gaps;
}
// The release the critical-flow checks came with: an approval made before (no `critical` stamp — gates.js stamps the design and
// the test-plan approvals) is never flagged by them (the design weigh rule, A review 3).
const CRITICAL_FLOW_SINCE = "1.33";
// spec_doctor's two warns over a criticalFlowState with signals — never an approval check. which: "design" (critical-flows: the
// requirements / design answer the race) or "test-plan" (critical-flow-tests: the plan has the rows). opts: { approval, plan,
// projectDir — its track packs' and templates' rows are template text too, feature — { dir, slug, tracks, createdAt }: the values
// its scaffold filled in }. → { id, status, detail }.
function criticalFlowCheck(which, state, lang, opts = {}) {
  const W = i18n.msg(lang).designWeigh.criticalFlows;
  const words = state.signals.map((w) => `'${w}'`).join(", ");
  const legacy = isRecord(opts.approval) && opts.approval.critical !== true;
  if (which === "design") {
    const id = "critical-flows";
    if (state.answered) return { id, status: "pass", detail: W[state.answered](words) };
    return legacy ? { id, status: "pass", detail: i18n.msg(lang).designWeigh.legacyApproval(W.open(words), CRITICAL_FLOW_SINCE) } : { id, status: "warn", detail: W.open(words) };
  }
  const id = "critical-flow-tests";
  const gaps = criticalPlanGaps(state, opts.plan, lang, opts.projectDir, opts.feature);
  if (!gaps.length) return { id, status: "pass", detail: W.rowsOk(words) };
  const detail = W.rowsMissing(words, gaps.map((g) => W.gap[g]).join("; "));
  return legacy ? { id, status: "pass", detail: W.legacyPlan(detail, CRITICAL_FLOW_SINCE) } : { id, status: "warn", detail };
}
const CRITICAL_FLOW_IDS = new Set(["critical-flows", "critical-flow-tests"]);
// +dist: a criterion about duplicated / redelivered messages, and one about a dependency being down, EN/PT/ES.
// (+ "arrives twice" / "duas vezes" / "dos veces", a redelivery; + "goes down", "unreachable", ES "está caído" — the
// ES template's own word —, pt-BR "fora do ar", PT "em baixo" / "inacessível". Literal alternations: linear.)
const RE_DIST_DELIVERY = /idempot|duplicat|duplica|dedup|exactly[ -]once|at[ -]least[ -]once|exatamente uma vez|pelo menos uma vez|exactamente una vez|al menos una vez|more than once|mais de uma vez|más de una vez|twice|duas vezes|dos veces|re-?deliver|reentreg/i;
const RE_DIST_FAILURE = /unavailable|is down|goes down|went down|unreachable|timeout|timed out|times out|indispon[íi]ve|n[ãa]o est[áa] dispon[íi]vel|fora do ar|(?:est[áa]|estiver|fica|ficar) em baixo|inacess[íi]vel|no est[áa] disponible|est[áa] ca[íi]d[oa]|se cae|inalcanzable|tempo limite|tiempo de espera|partition|parti[çc][ãa]o|partici[óo]n/i;
function clarify(projectDir, name) {
  const f = existingFeature(projectDir, name);
  if (!f.ok) return { ok: false, error: f.error, code: f.code };
  const dir = f.dir;
  // clarify asks what THIS kind / size's doctor asks, never more: a change (one change.md) is read as its
  // criteria view (changeViews — the task blocks out; lines still point into change.md) and asked only about its own sections,
  // its EARS and its markers; a size s feature (one story — "a second story, edge cases or NFRs mean size m") is not asked for
  // edge cases or NFRs. It looped needs-clarification on a change doctor passed (/grill confirms with spec_clarify).
  const st = stateData(dir).data || {};
  const kind = typeof st.kind === "string" ? st.kind : "feature";
  const change = kind === "change";
  const size = featureSize(dir);
  const file = change ? CHANGE_FILE : "requirements.md";
  const full = readIfExists(path.join(dir, file));
  if (full == null) return { ok: false, error: errs(projectDir, f.slug).requirementsMissing(f.slug) };
  const reqs = change ? changeViews(full).criteria : full;
  const tracks = detectTracks(dir);
  const fm = i18n.msg(featureLang(projectDir, name));
  const q = fm.clarify; // localized clarification questions
  const questions = [];
  const add = (s) => { if (!questions.includes(s)) questions.push(s); };

  // Author-marked ambiguities take priority — resolve every [NEEDS CLARIFICATION] first (a change: anywhere in change.md).
  const markers = clarificationMarkers(full);
  // a bugfix's bug.md too — its Reproduction / Root Cause are what its requirements / design gates sign off (they refuse on these)
  if (kind === "bugfix") markers.push(...clarificationMarkers(readIfExists(path.join(dir, "bug.md")) || ""));
  markers.forEach((mk) => add(q.resolveMarker(mk)));

  // Spec-Kit-style structure checks (headings matched EN/PT/ES) — a change has no stories, success criteria or priorities
  if (!change) {
    if (!RE_SUCCESS_CRITERIA.test(reqs)) add(q.addSuccessCriteria);
    else if (!/\bSC-\d+/.test(reqs)) add(q.idSuccessCriteria);
    if (!/\bP1\b/.test(reqs)) add(q.prioritize);
    if (!RE_INDEPENDENT_TEST.test(reqs)) add(q.independentTest);
  }

  // EARS-derived: vague terms + missing IDs
  const e = earsValidate(reqs);
  for (const i of e.issues || []) {
    if (i.code === "vague") add(q.quantifyVague(i.line, i.text.slice(0, 80)));
  }
  // Leftover template placeholders (placeholderReport: bracketed prose, the TODO sentinel — never tags, IDs, links,
  // checkboxes or code) plus TBDs, as ONE question naming file:line and the text (it used to be one "Resolve
  // placeholder/TBD on line N" per line). A removed track's [SaaS]/[AI] criteria are inactive, not asked about.
  // (A change: change.md whole — its task slots are its plan's placeholders too — named as change.md.)
  const active = artifactReport(dir, file, tracks);
  const drop = inactiveMarkerLines(full, tracks);
  const tbd = [];
  // Comments are blanked, not deleted: their newlines stay, so `i` is the real line — the same index `drop` and
  // artifactReport's items use (stripping a multi-line comment shifted every TBD below it). The comments: blankHtmlComments —
  // commentLines', the gate's reading (1.44: a "<!--" in code is text, one with no "-->" outside code after it is text; a TBD
  // glued to a word across a comment reads as rendered — `x<!-- c -->TBD` is "xTBD"; a TBD in fenced code is still asked).
  blankHtmlComments(full).split(/\r?\n/).forEach((l, i) => { if (!drop.has(i) && /(?<![\p{L}])TBD(?![\p{L}])/u.test(l.slice(0, 2000))) tbd.push({ line: i + 1, text: "TBD" }); });
  const slots = [...active.items, ...tbd].sort((a, b) => a.line - b.line);
  if (slots.length) {
    const shown = slots.slice(0, 8).map((p) => `${file}:${p.line} ${p.text.length > 40 ? p.text.slice(0, 39) + "…" : p.text}`);
    if (slots.length > 8) shown.push(fm.gates.more(slots.length - 8));
    add(fm.gates.clarifyPlaceholders(file, slots.length, shown.join(", ")));
  }
  if (change) return clarifyChange(projectDir, f, { full, e, tracks, fm, add, questions });
  // missing structural sections (matched EN/PT/ES) — size s: edge cases and NFRs mean size m (its template says so)
  if (size !== "s" && !RE_EDGE_CASES.test(reqs)) add(q.edgeCases);
  if (!RE_OUT_OF_SCOPE.test(reqs)) add(q.outOfScope);
  // A bugfix's requirements (EN/PT/ES template) have no NFR section by design — the fix restores behaviour that already
  // existed — so asking for one kept every filled bugfix at needs-clarification forever. A feature is still asked.
  const bugfix = kind === "bugfix";
  if (!bugfix && size !== "s" && !RE_NFR.test(reqs)) add(q.nfr);
  // Unwanted-behaviour criteria: IF…THEN / SE…ENTÃO / SI…ENTONCES (CUANDO is WHEN, not IF) — per CRITERION, so an
  // IF on one line and its THEN on the next (wrapped EARS) count.
  const RE_IF_THEN = /(?<![\p{L}\p{N}_])(IF|SE|SI)(?![\p{L}\p{N}_]).{0,400}?(?<![\p{L}\p{N}_])(THEN|ENTÃO|ENTAO|ENTONCES)(?![\p{L}\p{N}_])/iu;
  if (!criterionBlocks(reqs).blocks.some((b) => RE_IF_THEN.test(b.text))) add(q.unwanted);
  // track-specific
  if (tracks.includes("saas") && !/tenant|inquilino/i.test(reqs)) add(q.tenant);
  if (tracks.includes("saas") && !RE_RATE_LIMIT.test(reqs)) add(q.rateLimit);
  if (tracks.includes("ai") && !/quality|qualidade|calidad|golden|refus/i.test(reqs)) add(q.aiQuality);
  if (tracks.includes("ai") && !/cost|cust[aoe]|custar|coste|token/i.test(reqs)) add(q.aiCost);
  const QP = fm.secPrivacy.clarify;
  if (tracks.includes("sec") && !RE_ACCESS_DENIED.test(reqs)) add(QP.secAccess);
  if (tracks.includes("sec") && !/secret|segredo|secreto|credential|credencia|token/i.test(reqs)) add(QP.secSecrets);
  if (tracks.includes("privacy") && !RE_SUBJECT_RIGHTS.test(reqs)) add(QP.privacyRights);
  if (tracks.includes("privacy") && !/retention|reten[çc][ãa]o|retenci[óo]n|conserva[çc][ãa]o|conservaci[óo]n/i.test(reqs)) add(QP.privacyRetention);
  // the constraint nudge (one question, bounded): the user's text of the spec names queues / events / concurrency /
  // transactions (two concepts, or one strong phrase), and neither requirements.md nor design.md states a consistency model,
  // a delivery guarantee or idempotency (A review 1 / 2 / 7).
  const nudge = constraintNudge(projectDir, dir, reqs, tracks, (stateData(dir).data || {}).kind || "feature", featureLang(projectDir, name));
  if (nudge) add(fm.designWeigh.clarifyConsistency(nudge.signals.map((w) => `'${w}'`).join(", ")));
  // 1.33: a critical flow (stock, a coupon, a balance, a booking, an invite, a quota, a payment) with no database-level answer to two
  // identical requests at once — one question of its own, beside the consistency one (both may be asked)
  const critical = criticalFlowNudge(projectDir, dir, reqs, tracks, kind, featureLang(projectDir, name));
  if (critical) add(fm.designWeigh.clarifyCriticalFlow(critical.signals.map((w) => `'${w}'`).join(", ")));
  // 1.62: what the feature opens — a login, a record read by its id, an admin area, an upload, an address someone types, a shared
  // link — with the question an attack tool asks first left unanswered: one question naming each (never with +sec, which owns it)
  const exposed = exposedNudge(exposedState(projectDir, tracks, kind, featureLang(projectDir, name), { reqs, design: readIfExists(path.join(dir, "design.md")) || "" }), featureLang(projectDir, name));
  if (exposed) add(exposed.question);
  if (tracks.includes("dist") && !RE_DIST_DELIVERY.test(reqs)) add(QP.distDelivery); // 1.17 D
  if (tracks.includes("dist") && !RE_DIST_FAILURE.test(reqs)) add(QP.distFailure);
  return clarifyResult(projectDir, f, tracks, fm, add, questions, [nudge, critical, exposed && exposed.nudge].filter(Boolean));
}
// The glossary questions and the result, for every kind. The glossary: every word it says to avoid that
// requirements.md / design.md use (a change: change.md) — at most 10 questions, then one pointing at doctor. No glossary →
// nothing asked.
function clarifyResult(projectDir, f, tracks, fm, add, questions, nudges) {
  const gl = glossaryEntries(f.root);
  const gh = glossaryHits(f.dir, gl, { projectDir, lang: featureLang(projectDir, f.slug) });
  const Q = fm.quality;
  gh.slice(0, 10).forEach((h) => add(Q.glossaryQuestion(h.locations.join(", "), h.word, h.term, h.definition)));
  if (gh.length > 10) add(Q.glossaryMore(gh.length - 10));

  const res = { ok: true, feature: f.slug, tracks: trackLabel(tracks), gapCount: questions.length, questions, verdict: questions.length ? "needs-clarification" : "clear" };
  if (gh.length) res.glossary = gh.map((h) => ({ word: h.word, term: h.term, count: h.count, locations: h.locations })); // 1.16 Q3 (stable)
  // 1.17 A2 (stable): [{ code: "consistency-unstated", signals }]; 1.33: + { code: "critical-flow-unstated", signals }, after it;
  // 1.62: + { code: "exposed-surface-unstated", signals, surfaces }, last
  if (nudges && nudges.length) res.nudges = nudges;
  // Past GLOSSARY_MAX_ENTRIES entries the rest is never read: said (stable counts + the localized note), never silent.
  if (gl && gl.truncated) Object.assign(res, { glossaryTruncated: { read: gl.entries.length, total: gl.total }, glossaryNote: Q.glossaryTruncated(gl.entries.length, gl.total) });
  return res;
}
// a change's own questions (doctor's view of a change): its Summary and Approach written, 1–3 EARS criteria, its
// XS scope (change-scope's detail) — never stories, success criteria, priorities, edge cases, NFRs, IF…THEN or a track's questions.
const CHANGE_SUMMARY_SYN = ["summary", "resumo", "resumen"];
const CHANGE_APPROACH_SYN = ["approach", "abordagem", "enfoque"];
function clarifyChange(projectDir, f, c) {
  const { full, e, tracks, fm, add, questions } = c;
  const q = fm.clarify;
  const written = (syn) => { const b = extractSection(full, syn); return b != null && !!stripHtmlComments(b).trim(); };
  if (!written(CHANGE_SUMMARY_SYN)) add(q.changeSummary);
  if (!(e && e.summary && e.summary.criteriaDetected > 0)) add(q.changeCriteria);
  if (!written(CHANGE_APPROACH_SYN)) add(q.changeApproach);
  const sc = changeScope(f.dir, tracks, featureLang(projectDir, f.slug));
  if (!sc.ok && sc.acs > 0) add(q.changeScope(sc.detail));
  return clarifyResult(projectDir, f, tracks, fm, add, questions, []);
}

module.exports = { XAC_OPTS, crossFeatureAcs, crossAcDoctorDetail, renderCrossAcsMd, glossaryEntries, glossaryHits, glossBuiltinLines, briefGlossary,
  TRADEOFFS_SYN, RISKS_SYN, SILENT_SYN, DESIGN_WEIGH_IDS, weighSection, designWeighChecks, designReuseGated, REUSE_SYN, reuseQuotedSection, briefReuse,
  clarify, criticalFlowState, criticalFlowCheck, CRITICAL_FLOW_IDS,
  designWeighState, RE_OTHER_USER_ROW, RE_RATE_LIMIT, specTemplateSets, userSpecText, withoutOutOfScope,
  DESIGN_SYSTEM_FILE, designSystemRegistry, designSystemUsage, designSystemFindings, designSystemCheck, designSystemGated, briefDesignSystem,
  designSystemDeprecatedCheck, dsReplacement, dsKey, dsCell, dsNameSlot, RE_DS_COMPONENT_HEAD, RE_DS_COL, packageDependencies, projectDependencies, jsonPlain,
  UI_STATES_CHECK, uiStateMatrix, uiStatesCheck, projectPath, onDisk, REF_EXAMPLES_CHECK, referenceExamples, briefExamples, referenceExamplesCheck, __link };
