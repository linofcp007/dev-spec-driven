"use strict";

/**
 * dev-spec-driven i18n — what every language shares: the language codes (BASE_LANGS / LANGS, canonicalLang,
 * normalizeLang, baseLang), the template's track criteria and the order the builders render them in (TEMPLATE_ACS,
 * MARKER_TRACK_ORDER, signalTracks), and the template test IDs / rows every language's builders number alike
 * (templateTests, greenLine, templateTestRows). Zero-dependency, data-only.
 *
 * Part of the localized content behind mcp/lib/i18n.js (the facade, which assembles the tables and is what the engine
 * requires): each authored language's blocks live in i18n/en.js · pt.js · es.js (they require this file at load time),
 * the pt-BR derivation in i18n/pt-br.js. The language model and the English-stable tokens are described in i18n.js.
 */

const path = require("path");

// the CLI line a person can RUN. A plugin install puts no `dev-spec` on PATH (only `npm link` does), so a message
// that tells someone to run the CLI names THIS clone's script — `${DEV_SPEC} done <f> <n> --run` in every language, never
// a bare `dev-spec done …` (the 1.19 eval run relayed exactly that to a user, who could not run it). The path is resolved
// from this file's place (mcp/lib/i18n/ → the clone root), with forward slashes (bash, PowerShell and cmd.exe all read
// them). Quoted to paste as is into bash AND PowerShell: double quotes, unless the path holds a character one of them
// expands or ends a string on there (" $ ` ! and the curly double quotes PowerShell also reads) — then single quotes
// (literal in both); a path that also holds a single quote gets a <placeholder> (no quoting survives both shells).
// Text written into a COMMITTED file (ROADMAP.md, SPECS.md, UPGRADE.md, the exports, retro.md) goes through portableCli():
// a machine path never lands in git — there the CLI keeps its name, `dev-spec`.
const RE_CLI_UNSAFE_DOUBLE = /["$`!“”„]/;
const RE_CLI_UNSAFE_SINGLE = /['‘’‚‛]/;
function cliQuote(p) {
  const s = String(p).replace(/\\/g, "/");
  if (!RE_CLI_UNSAFE_DOUBLE.test(s)) return '"' + s + '"';
  if (!RE_CLI_UNSAFE_SINGLE.test(s)) return "'" + s + "'";
  return '"<dev-spec-driven>/cli/dev-spec.js"';
}
const DEV_SPEC_SCRIPT = path.resolve(__dirname, "..", "..", "..", "cli", "dev-spec.js").replace(/\\/g, "/");
// `node "<clone>/cli/dev-spec.js"` — the runnable stand-in for `dev-spec` (a message appends the subcommand and its arguments).
const cliPrefix = (script) => "node " + cliQuote(script || DEV_SPEC_SCRIPT);
const DEV_SPEC = cliPrefix();
// 1.43 fix 2 (R2-GARDEN-01): the CLI line that records a run made by hand, for a task whose _Verify:_ names no command — ONE
// writer, for next_action's recommendation (every language) and the garden's item. Its exit code is the user's, never
// pre-filled: as printed it refuses (`--exit` must be an integer; a shell reads `<` as a redirection) and records nothing.
// The placeholders stay English, like `<feature>` in every language's commands.
const recordRunLine = (slug, n) => `${DEV_SPEC} done ${slug} ${n} --cmd "<the command you ran>" --exit <its exit code>`;
// The runnable line → its portable form, for a file meant to be committed — as written, or HTML-escaped (ROADMAP.html and
// the HTML export escape its quotes).
const DEV_SPEC_HTML = DEV_SPEC.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
function portableCli(text) {
  if (typeof text !== "string") return text;
  let s = text;
  if (s.includes(DEV_SPEC)) s = s.split(DEV_SPEC).join("dev-spec");
  if (DEV_SPEC_HTML !== DEV_SPEC && s.includes(DEV_SPEC_HTML)) s = s.split(DEV_SPEC_HTML).join("dev-spec");
  return s;
}

// The AUTHORED locales (one hand-written block each in BUILD / STEERING / MSG / BRIEF / EVALS_README — i18n/<lang>.js) and
// every locale the engine speaks: pt-BR is DERIVED from pt — see "pt-BR — a derived locale" in i18n/pt-br.js.
const BASE_LANGS = ["en", "pt", "es"];
const LANGS = [...BASE_LANGS, "pt-BR"];
// The strict reading every surface validates with (MCP `lang` enum, CLI --lang, templates): a known code or alias → the
// canonical code, anything else → null. pt / pt-PT / pt_PT stay European Portuguese; pt-BR / pt_BR / pt-br / ptbr → pt-BR.
const LANG_ALIASES = { "pt-pt": "pt", pt_pt: "pt", "pt-br": "pt-BR", pt_br: "pt-BR", ptbr: "pt-BR" };
function canonicalLang(l) {
  if (typeof l !== "string") return null;
  const s = l.trim().toLowerCase();
  if (Object.prototype.hasOwnProperty.call(LANG_ALIASES, s)) return LANG_ALIASES[s];
  return BASE_LANGS.includes(s) ? s : null;
}
// The lenient reading the engine stores and renders with: a canonical code, else its first two letters (es-MX → es,
// en-US → en), else en.
function normalizeLang(l) {
  const c = canonicalLang(String(l == null || l === "" ? "en" : l));
  if (c) return c;
  const s = String(l || "en").toLowerCase().slice(0, 2);
  return BASE_LANGS.includes(s) ? s : "en";
}
// The language family (pt-BR → pt): what grammar-level rules (the classifier's "no" = em+o) follow.
function baseLang(l) {
  return normalizeLang(l).slice(0, 2);
}

// The template's test IDs: one per template AC of the active tracks, numbered in the order the requirements template
// lists them. The test-plan and tasks builders (every language) share it, so a fresh +tdd scaffold plans a test for
// every AC and every planned test is made green by a task (it used to start with AC-3/AC-4/US-2.AC-1 uncovered and
// T-02 unmapped).
const TEMPLATE_ACS = { core: ["US-1.AC-1", "US-1.AC-2", "US-1.AC-3", "US-1.AC-4", "US-2.AC-1"], saas: ["US-1.AC-5", "US-1.AC-6"], ai: ["US-1.AC-7", "US-1.AC-8", "US-1.AC-9"],
  sec: ["US-1.AC-10", "US-1.AC-11", "US-1.AC-12"], privacy: ["US-1.AC-13", "US-1.AC-14", "US-1.AC-15"],
  dist: ["US-1.AC-16", "US-1.AC-17", "US-1.AC-18", "US-1.AC-19"], // +dist
  api: ["US-1.AC-20", "US-1.AC-21", "US-1.AC-22", "US-1.AC-23"], // +api
  ui: ["US-1.AC-24", "US-1.AC-25", "US-1.AC-26", "US-1.AC-27"], // +ui
  obs: ["US-1.AC-28", "US-1.AC-29", "US-1.AC-30", "US-1.AC-31"], // +obs
  data: ["US-1.AC-32", "US-1.AC-33", "US-1.AC-34", "US-1.AC-35"], // +data
  port: ["US-1.AC-36", "US-1.AC-37"] }; // +port (1.36)
// The optional tracks whose template criteria / tasks / sections follow the core ones, in track order.
const MARKER_TRACK_ORDER = ["saas", "ai", "sec", "privacy", "dist", "api", "ui", "obs", "data", "port"];
// Each one's section marker as the templates write it — [SaaS], [AI], [SEC] … (English-stable; engine/tracks.js TRACK_MARKER).
const MARKER_TAG = Object.fromEntries(MARKER_TRACK_ORDER.map((t) => [t, "[" + (t === "saas" ? "SaaS" : t.toUpperCase()) + "]"]));
// The tracks classification.md lists signals for: +tdd, the built-in marker tracks, then a project's track packs (any
// other name in the feature's track list), in its order.
function signalTracks(tracks) {
  const builtIn = ["core", "tdd", ...MARKER_TRACK_ORDER];
  return ["tdd", ...MARKER_TRACK_ORDER, ...(tracks || []).filter((t) => typeof t === "string" && !builtIn.includes(t))];
}
// feature sizes (spec_create {size}): xs is the one-file change (change.md), s a one-story scaffold, m / l today's
// chain with the duplicates merged. No size = the 1.20 scaffolds, byte for byte (every builder takes `a.size` undefined).
const FEATURE_SIZES = ["xs", "s", "m", "l"];
// The core template criteria of a size: S keeps one story with two criteria — AC-1 (WHEN) and AC-2 (IF…THEN, the error path);
// the track criteria keep their numbers at every size (US-1.AC-5… — a gap after AC-2 is fine: IDs are stable, not contiguous).
const SIZE_CORE_ACS = { s: ["US-1.AC-1", "US-1.AC-2"] };
function coreTemplateAcs(size) {
  return Object.prototype.hasOwnProperty.call(SIZE_CORE_ACS, size) ? SIZE_CORE_ACS[size] : TEMPLATE_ACS.core;
}
// Core design sections a track's own sections supersede on a SIZED scaffold (DATA: a track that owns a concern the core
// design also asks about): the builders leave the core section out when one of its tracks is on. Keys = the core sections every
// language's design builder names; values = the tracks that supersede them. A new built-in track adds its entry here.
const CORE_SUPERSEDED_BY = { apiContracts: ["api"], errorHandling: ["api"], securityConsiderations: ["sec"], testingStrategy: ["tdd"] };
const coreSuperseded = (a, key) => !!a.size && (CORE_SUPERSEDED_BY[key] || []).some((t) => (a.tracks || []).includes(t));
function templateTests(tracks, size) {
  const ids = {};
  let n = 0;
  for (const t of Object.keys(TEMPLATE_ACS)) {
    if (t !== "core" && !(tracks || []).includes(t)) continue;
    for (const ac of t === "core" ? coreTemplateAcs(size) : TEMPLATE_ACS[t]) ids[ac] = "T-" + String(++n).padStart(2, "0");
  }
  return ids;
}
// `_Makes green: T-0x, …_` for these template ACs — only on a +tdd scaffold (green = templateTests, else null).
function greenLine(green, ...acs) {
  return green ? "\n  - _Makes green: " + acs.map((ac) => green[ac]).join(", ") + "_" : "";
}
// The test-plan matrix rows of the template ACs — row(testId, layer, kind, description, acId, file) formats one per
// language, L holds that language's layer names and descriptions. Kind stays English-stable (example | property): the
// ubiquitous AC-4 ("always-true property") and tenant isolation ("never") are invariants, the event-driven ones examples.
// acs: the feature's REAL AC IDs (a test plan scaffolded after requirements.md was written — spec_add_track tdd): one
// generic row each (T-01…, unit, example, [behavior]) instead of the template's, whose IDs the feature may not define.
function templateTestRows(tracks, row, L, acs, size) {
  if (Array.isArray(acs) && acs.length) {
    return acs.map((ac, i) => row("T-" + String(i + 1).padStart(2, "0"), "unit", "example", L.behavior, ac, "tests/unit/...")).join("\n");
  }
  // An EMPTY list: requirements.md was written and defines no AC ID (an import without criteria) — one generic row whose
  // Covers cell is a slot, never the template's US-1.AC-1… rows (phantoms for trace_check). 1.14 full review Pa4.
  if (Array.isArray(acs)) return row("T-01", "unit", "example", L.behavior, L.acSlot, "tests/unit/...");
  const T = templateTests(tracks, size);
  const r = (ac, layer, desc, file, kind = "example") => row(T[ac], layer, kind, desc, ac, file);
  // size S — its two core criteria (AC-2 is the IF…THEN error path there)
  const rows = size === "s" ? [r("US-1.AC-1", "unit", L.behavior, "tests/unit/..."), r("US-1.AC-2", "unit", L.recovery, "tests/unit/...")]
    : [r("US-1.AC-1", "unit", L.behavior, "tests/unit/..."), r("US-1.AC-2", L.integration, L.behavior, "tests/integration/..."),
      r("US-1.AC-3", "unit", L.recovery, "tests/unit/..."), r("US-1.AC-4", "unit", L.property, "tests/unit/...", "property"),
      r("US-2.AC-1", L.integration, L.behavior, "tests/integration/...")];
  if (T["US-1.AC-5"]) rows.push(r("US-1.AC-5", L.integration, L.tenant, "tests/integration/...", "property"), r("US-1.AC-6", L.load, L.latency, "load-test.md"));
  if (T["US-1.AC-7"]) rows.push(r("US-1.AC-7", "eval", L.golden, "evals/golden.json"), r("US-1.AC-8", "eval", L.injection, "evals/adversarial.json"),
    r("US-1.AC-9", L.integration, L.cost, "tests/integration/..."));
  // +sec: abuse-case tests; "never" rules (cross-user access, secrets in output) are invariants → property.
  if (T["US-1.AC-10"]) rows.push(r("US-1.AC-10", L.integration, L.unauthenticated, "tests/integration/..."),
    r("US-1.AC-11", L.integration, L.forbidden, "tests/integration/...", "property"), r("US-1.AC-12", L.integration, L.noSecrets, "tests/integration/...", "property"));
  if (T["US-1.AC-13"]) rows.push(r("US-1.AC-13", L.integration, L.exportData, "tests/integration/..."), r("US-1.AC-14", L.integration, L.erasure, "tests/integration/..."),
    r("US-1.AC-15", "unit", L.retention, "tests/unit/..."));
  // +dist: failure-injection tests; "exactly one effect" and "no lost update" hold for every delivery count /
  // interleaving → property.
  if (T["US-1.AC-16"]) rows.push(r("US-1.AC-16", L.integration, L.outboxCrash, "tests/integration/..."),
    r("US-1.AC-17", L.integration, L.duplicateDelivery, "tests/integration/...", "property"), r("US-1.AC-18", L.integration, L.lostUpdate, "tests/integration/...", "property"),
    r("US-1.AC-19", L.integration, L.dependencyDown, "tests/integration/..."));
  // +api: contract tests against the spec; an Idempotency-Key replay has one effect however often it is repeated → property;
  // the breaking-change diff compares the contract with the published one.
  if (T["US-1.AC-20"]) rows.push(r("US-1.AC-20", L.contract, L.problemJson, "tests/contract/..."),
    r("US-1.AC-21", L.integration, L.idempotencyReplay, "tests/integration/...", "property"), r("US-1.AC-22", L.integration, L.staleEtag, "tests/integration/..."),
    r("US-1.AC-23", L.contract, L.breakingDiff, "tests/contract/..."));
  // +ui: a keyboard-only walk-through + an automated accessibility check (e2e); a form keeps every value for any set of
  // invalid fields → property; the view's states under visual regression; a failed load keeps what was shown.
  if (T["US-1.AC-24"]) rows.push(r("US-1.AC-24", "e2e", L.keyboardA11y, "tests/e2e/..."),
    r("US-1.AC-25", L.component, L.formErrors, "tests/component/...", "property"), r("US-1.AC-26", L.visual, L.emptyState, "tests/visual/..."),
    r("US-1.AC-27", L.component, L.loadError, "tests/component/..."));
  // +obs: every request emits its telemetry → property; an alert fires in a staged failure, a rollback drill, fault injection.
  if (T["US-1.AC-28"]) rows.push(r("US-1.AC-28", L.integration, L.telemetry, "tests/integration/...", "property"),
    r("US-1.AC-29", L.integration, L.burnAlert, "tests/integration/..."), r("US-1.AC-30", L.integration, L.rollbackDrill, "tests/integration/..."),
    r("US-1.AC-31", L.integration, L.readiness, "tests/integration/..."));
  // +data: data-quality checks on fixture batches and an idempotent re-run hold for every batch / every re-run → property; a
  // stale partition fires the freshness alert; the schema-change compatibility check runs against the published schema (contract).
  if (T["US-1.AC-32"]) rows.push(r("US-1.AC-32", L.integration, L.dataQuality, "tests/integration/...", "property"),
    r("US-1.AC-33", L.integration, L.idempotentRerun, "tests/integration/...", "property"), r("US-1.AC-34", L.integration, L.freshness, "tests/integration/..."),
    r("US-1.AC-35", L.contract, L.schemaChange, "tests/contract/..."));
  // +port (1.36): the differential check over the corpus — the same output, the same error, for EVERY corpus case → property.
  if (T["US-1.AC-36"]) rows.push(r("US-1.AC-36", L.integration, L.differential, "tests/differential/...", "property"),
    r("US-1.AC-37", L.integration, L.differentialErrors, "tests/differential/...", "property"));
  return rows.join("\n");
}

// the stop gate's line-start claim (each language's stopGate.claims builds its own from its words): "Done.", "✅ Feito",
// "Hecho — 12 tests pass", "Completed task 3". The word opening its line (after markup or an emoji) claims the work only when it
// stands alone on that line (punctuation, markup or an emoji after it), an emoji follows it, the rest of the line names the tests /
// tasks / verification (`tested`), or the work itself follows it (`work`). "Done. I updated the README as you asked." and "Listo,
// aquí tienes el resumen." say nothing about a feature's tasks: the gate sent such turns back while any recent tick was unverified.
// `words`, `tested`, `work`: regex sources. → a regex source (the engine wraps it as a whole word, flags gimu).
function stopLineClaim(words, tested, work) {
  const mark = String.raw`[ \t*_#>\p{Extended_Pictographic}\uFE0F\u2713\u2714-]`;
  const emoji = String.raw`(?:\p{Extended_Pictographic}|\u2713|\u2714)`;
  return String.raw`^${mark}*${words}[*_]*(?:(?=[ \t]*${emoji})|(?=[ \t]*(?:[.,!:—–-]+[ \t*_\uFE0F]*)?(?:${emoji}[ \t\uFE0F]*)*$)` +
    String.raw`|(?=[ \t]*[.,!:—–-][^\n]*?(?<![\p{L}\p{N}_])${tested}(?![\p{L}\p{N}_]))|\s+${work})`;
}

// The stop gate's admissions, what they share (1.53) — in no language's file, as a message mixes them ("Unverified: nada").
// STOP_NONE: what follows a label and says nothing is in it — "Unverified: none", "Por verificar (nada)", a heading or a bullet below it, the
// next cell of a row the label opens, in brackets or quotes, behind a tick or an arrow ("(none)", "→ none", "✅ nada"), with what says the same
// after it ("none left", "nada pendente", "nenhuma tarefa"). The clause ends right after it ("nothing was run" is honest) and takes nothing back ("none, except
// task 3"). STOP_NONE_OF: up to four more words of the label first ("Unverified tasks: 0", "Not verified by hand: none"). STOP_ZERO_OF: a zero
// out of a total, after a label that counts what is missing alone ("Unverified: 0 of 12" — "not run (0/12)" says none was run).
const STOP_EXCEPT = String.raw`(?:[ \t]{0,3}(?:[,(—–-][ \t]{0,3})?(?:except|excluding|besides|apart|other|save|exceto|excepto|salvo|menos|fora|tirando|al[ée]m|aparte|a[ \t]não[ \t]ser|sen[ãa]o|sino)|[ \t]{1,3}but)(?![\p{L}\p{N}_])`;
const STOP_NONE_END = String.raw`(?!${STOP_EXCEPT})(?=[ \t]{0,3}(?:[.!,;:](?:(?![\p{L}\p{N}_])|_)|[)(|—–]|-[ \t]|$|\p{Extended_Pictographic}|\u2713|\u2714))`;
const STOP_MARK = String.raw`(?:\p{Extended_Pictographic}|[\u2713\u2714\uFE0F])`;
const STOP_TASKS = String.raw`(?:tasks?|items?|tarefas?|itens|tareas?|[íi]tems?)`;
const STOP_NONE = String.raw`(?:[ \t]{0,3}(?:=>|-{1,2}>|[:=(—–→]|-{1,2})[ \t]{0,3}|[ \t]{0,3}${STOP_MARK}{0,2}[ \t]{0,3}:?[ \t]{0,3}\n[ \t\n]{0,8}(?:(?:[-+]|\d[.)])[ \t]{1,3}(?:\[[xX ]\][ \t]{1,3})?)?|[ \t]{0,9}(?<=^[ \t]{0,6}\|[^|\n]{0,80})\|[ \t]{0,9})(?:${STOP_MARK}{1,2}[ \t]{0,2})?[_("'\[“]{0,3}` +
  String.raw`(?:none|nothing|nil|n\/a|nada|(?:nenhuma?s?|nenhuns|ning[uú]n(?:[oa]s?)?|no|sem|sin|0|zero|cero)[ \t]${STOP_TASKS}|nenhuma?s?|nenhuns|ning[uú]n(?:[oa]s?)?|0|zero|cero)` +
  String.raw`(?:[ \t](?:left|remaining|pending|outstanding|pendentes?|restantes?|pendientes?))?[_)"'\]”]{0,3}` +
  STOP_NONE_END;
// …after "not run" only where it stands as a label of its own ("Not run: none", "Tests not run: 0"): "E2E tests: not run (n/a)", "Integration tests not run: none" say they were not
const STOP_RUN_LABEL = String.raw`(?<=(?:^|[.!?;|][ \t]{0,3}|[-+][ \t]{1,3})(?:(?:tests?|testes|pruebas|checks?|suites?)[ \t])?\p{L}{2,6}[ \t]\p{L}{2,12})`;
const STOP_LABEL = String.raw`(?:[ \t]{1,2}[\p{L}\p{N}_'’#\/]{1,24}){0,4}`;
const STOP_NONE_OF = STOP_LABEL + STOP_NONE;
const STOP_ZERO_OF = String.raw`${STOP_LABEL}[ \t]{0,3}[:=|][ \t]{0,9}(?:0|zero|cero)[ \t]?(?:\/|of|de)[ \t]?\d{1,6}${STOP_NONE_END}`;
// "Nada ficou por verificar", "não há tarefas por verificar", "não marquei nada sem evidência": none is — pt.js's and pt-br.js's one copy (en.js
// STOP_EN_NOTHING). After a "não" a verb of state comes first: "o que não marquei ficou por verificar" names some.
const STOP_PT_NOTHING = String.raw`(?<![\p{L}\p{N}_])(?<!(?:quase|praticamente)[ \t])(?:(?:nada|nenhuma?|(?:não[ \t](?:há|existem?|restam?|sobram?|ficou|ficaram|deixei|tenho|temos)(?:[ \t](?:mais|nenhuma?))?|sem|nenhuma?|0|zero)[ \t](?:tarefas?|testes?|ite(?:m|ns)|passos?|crit[ée]rios?))[ \t](?:(?:est[áa]|ficou|fica|foi|marquei|marcad[oa]|deixei)[ \t]){0,2}|não[ \t](?:(?:est[áa]|ficou|fica|foi)[ \t]){0,2}(?:marcad[oa][ \t])?)`;
// One step of a clause, up to its next break — the "not only" checks look this far for an "only": "I did not test it only in Chrome" tested it,
// "I did not test it — I only read the code" did not. A dash (a hyphen with blanks around it too) breaks it as a comma does; a parenthesis is one step.
const STOP_STEP = String.raw`(?:[^.!?,;:\n(—–-]|-(?![\s-])|(?<![\s-])-(?=\s)|\([^)\n]{0,80}\))`;
// A line that ends there: the next one is no more of its sentence (blank, a bullet, the end) — "não verifiquei o login\na falhar" goes on.
const STOP_EOL = String.raw`$(?!\n[ \t]{0,12}(?!\d{1,3}[.)][ \t])[\p{L}\p{N}_(])`;

// +ui's state matrix (1.38): a language's UI_STATES — { labels: { <English-stable id>: label, … } in the matrix's order, head,
// view, a11y } — as the UI States template's table: a header row, its separator and one row per state, its other cells blank.
// The one source of the rows and of quality's uiStateLabels / uiStateHead / uiStateView / uiStateA11y.
const uiStateTable = (s) => [`| ${s.head} | ${s.view} | ${s.a11y} |`, "|---|---|---|", ...Object.values(s.labels).map((l) => `| ${l} | | |`)].join("\n");

// 1.41 a measured duration (ms) as the friction budget's messages print it — SI symbols and a dot decimal, the same in every language
// (as fmtHours): 850 ms · 4.2 s · 48 s · 3 min 10 s · 1 h 5 min. Not a number → "—".
function fmtMs(ms) {
  if (typeof ms !== "number" || !Number.isFinite(ms) || ms < 0) return "—";
  if (ms < 999.5) return Math.round(ms) + " ms";
  if (ms < 9950) return Math.round(ms / 100) / 10 + " s";
  const sec = Math.round(ms / 1000);
  if (sec < 60) return sec + " s";
  if (sec < 3600) return Math.floor(sec / 60) + " min" + (sec % 60 ? " " + (sec % 60) + " s" : "");
  const min = Math.round(sec / 60);
  return Math.floor(min / 60) + " h" + (min % 60 ? " " + (min % 60) + " min" : "");
}

// 1.46 (W-P, dev-guardian 3.22): a dev-guardian pass's tool id as its verdict names one — `guardian-` + 1–48 of [a-z0-9-] (dev-guardian
// pins every step that reads the change to that shape, so this never drops a real pass) — a string, never anything else. The one
// reading of that shape: W's passes from the verdict's `diff_passes` (engine/guardian.js) and the checks W's head names (checkNames).
const RE_GUARDIAN_PASS = /^guardian-[a-z0-9-]{1,48}$/;
const isGuardianPass = (t) => typeof t === "string" && RE_GUARDIAN_PASS.test(t);
// W's head (1.45): the checks one warning names — the known kinds among `kinds` (an array, in its order; anything else, or none of them
// known — a hand-edited state —: the test-integrity and suppression checks, as 1.41 named them), each spelled as `names` spells it;
// 1.46 (W-P): a pass of dev-guardian's that `names` does not know (its tool id — isGuardianPass) is known too, spelled as itself
function checkNames(kinds, names) {
  const named = (k) => Object.prototype.hasOwnProperty.call(names, k);
  const known = (Array.isArray(kinds) ? kinds : []).filter((k) => typeof k === "string" && (named(k) || isGuardianPass(k)));
  return (known.length ? known : ["test", "suppression"]).map((k) => (named(k) ? names[k] : k));
}
// "a" · "a<and>b" · "a, b<and>c" — and: the language's " and " / " e " / " y "
const andJoin = (list, and) => (list.length < 2 ? list.join("") : list.slice(0, -1).join(", ") + and + list[list.length - 1]);

module.exports = { BASE_LANGS, LANGS, LANG_ALIASES, canonicalLang, normalizeLang, baseLang, TEMPLATE_ACS, MARKER_TRACK_ORDER, MARKER_TAG, signalTracks, templateTests, greenLine, templateTestRows,
  STOP_RUN_LABEL, cliQuote, cliPrefix, DEV_SPEC_SCRIPT, DEV_SPEC, recordRunLine, portableCli, FEATURE_SIZES, SIZE_CORE_ACS, coreTemplateAcs, CORE_SUPERSEDED_BY, coreSuperseded, stopLineClaim, STOP_EXCEPT, STOP_NONE, STOP_NONE_OF, STOP_ZERO_OF, STOP_PT_NOTHING, STOP_STEP, STOP_EOL,
  uiStateTable, fmtMs, isGuardianPass, checkNames, andJoin };
