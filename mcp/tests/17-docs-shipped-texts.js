"use strict";
// Docs — properties of every text the plugin ships: a list of the built-in tracks names every track (1.42 UX-05); doctor's
// next gate, never readyToAdvance, is what an approval waits on (1.42 UX-01); naming advice names the code's language and no
// text or rendered message states the spec's language as an exclusion (1.44 LANGX). (17-docs*.js hold the docs' other guards.)

const fs = require("fs");
const path = require("path");

exports.run = async ({ all, S, root, tmp, require }) => {
  const js = JSON.stringify;
  const OPTIONAL = S.OPTIONAL_TRACKS, MARKED = Object.keys(S.TRACK_MARKER);

  // A run is LIST-SHAPED: 9 or more built-in track words (any case, so the markers count — `[SaaS]`, SAAS), each bare,
  // `+`-prefixed, `[ ]`- or backtick-wrapped, one after another, separated by `·` `,` `/` `|`, white space (line breaks too) or
  // and / e / y / or / ou / o. A run that names tdd or core lists the tracks (every optional one is due); any other run lists
  // the marked tracks (every TRACK_MARKER track is due) — 1.41 shipped +port missing from ten such lists, the starter
  // track.json's comment among them.
  // What the bound hides: a list of 8 or fewer track words is read as a deliberate subset and never judged — spec-critic.md's
  // tracks with steering files, example-spec-combined.md's `+sec` … `+port`, i18n.js's markers after [AI]. workflows.md's
  // `+sec / … / +data sections honoured` (a 7-list) was such a miss, fixed by hand; at 7 the fixed one would be a false
  // positive (+saas and +ai are named earlier in its table cell). Only a run is read: a list written as quoted code
  // (`["tdd", "saas", …]` — VALID_TRACKS itself), cut by prose or an ellipsis (`+tdd … +port`) is none.
  const MIN = 9;
  const NAME = "(?:" + S.VALID_TRACKS.join("|") + ")";
  const TOKEN = "[`\\[+]{0,3}" + NAME + "[`\\]]{0,2}";
  const SEP = "(?:\\s*[·,/|]\\s*|\\s+(?:and|e|y|or|ou|o)\\s+|\\s+)";
  const RUN = new RegExp("(?<![A-Za-z0-9_-])" + TOKEN + "(?:" + SEP + TOKEN + "){" + (MIN - 1) + ",}(?![A-Za-z0-9_])", "gi");
  const WORD = new RegExp("(?<![A-Za-z0-9_])" + NAME + "(?![A-Za-z0-9_])", "gi");
  const trackListRuns = (text) => [...text.replace(/\s+/g, " ").matchAll(RUN)].map((m) => {
    const names = new Set((m[0].match(WORD) || []).map((x) => x.toLowerCase()));
    const due = names.has("tdd") || names.has("core") ? OPTIONAL : MARKED;
    return { run: m[0], missing: due.filter((x) => !names.has(x)) };
  });
  const gaps = (text) => trackListRuns(text).map((r) => r.missing);

  { // --- the reader, on real shapes (each the shape of a list a text holds or held) ---
    const rows = [
      // commands/spec-change.md before 1.42: the add-track list without port (a 10-list: the threshold reads it)
      ["a · list with tdd and no port", "`spec_add_track {name, track}` (tdd · saas · ai · sec · privacy · dist · api · ui · obs · data,\nor a project pack)", [["port"]]],
      // tooling-reference.md's spec-hook row before 1.42: the backticked markers
      ["the backticked markers without [PORT]", "sections (`[SaaS]` `[AI]` `[SEC]` `[PRIVACY]` `[DIST]` `[API]` `[UI]` `[OBS]` `[DATA]`, and a track pack's)", [["port"]]],
      // a track list that names core but forgets tdd
      ["core without tdd", "Never a built-in track (core saas ai sec privacy dist api ui obs data port), a word", [["tdd"]]],
      // project-tracks.md's marker list, upper case, over a line break
      ["upper-case markers over a line break", "Never a built-in marker (SAAS / AI / SEC / PRIVACY / DIST / API / UI /\n  OBS / DATA), a story", [["port"]]],
      // tooling-reference.md's add-track row before 1.42: `/` with no spaces
      ["+x/+y with no spaces", "Escalate a feature to +tdd/+saas/+ai/+sec/+privacy/+dist/+api/+ui/+obs/+data (additive", [["port"]]],
      // a list closed by a conjunction, in Portuguese and in Spanish
      ["closed by 'e' (pt)", "os tracks tdd, saas, ai, sec, privacy, dist, api, ui, obs e data", [["port"]]],
      ["closed by 'y' (es)", "los tracks tdd, saas, ai, sec, privacy, dist, api, ui, obs y data", [["port"]]],
      // the engine's marker alternation (markdown.js) and a pack's reserved names (packs.js) — complete
      ["a complete regex alternation", "/\\[(?:SaaS|AI|SEC|PRIVACY|DIST|API|UI|OBS|DATA|PORT)\\]/", [[]]],
      ["the full track list", "(core +tdd +saas +ai +sec +privacy +dist +api +ui +obs +data +port)", [[]]],
      // the stated bound: an 8-list is a deliberate subset (agents/spec-critic.md, example-spec-combined.md)
      ["an 8-list is not read", "+sec / +privacy / +dist / +api / +ui / +obs / +data / +port sections honoured", []],
      // a word that only starts like a track ends the run there: "portability" is no `port`
      ["a word is no track", "tdd saas ai sec privacy dist api ui obs data portability", [["port"]]],
      // prose that uses track words is no run
      ["prose", "the ui reads the api and the data it gets from the core of the obs pipeline, ui first", []],
    ];
    const got = rows.map(([, text]) => gaps(text));
    all("1.42 UX-05: a list-shaped run of 9+ built-in track words names every track of its kind (tdd / core → every optional track; else every marked one), on real shapes; an 8-list and prose are not read (got " + js(got) + ")",
      Object.fromEntries(rows.map(([label, , want], i) => [label, () => js(got[i]) === js(want)])));
  }

  // The texts a repository ships, by property: every .md / .mdc but CHANGELOG*, and every .js. Not read: what its .gitignore
  // ignores (the engine's bundle, node_modules, dist/, tmp/…: never shipped), hidden folders (another tool's or local state —
  // .git, .specs, .claude) but the rule files the plugin ships to other tools (cli/commands.js RULE_FILES), examples/ and evals/
  // (worked projects and eval fixtures: data), the suites' own folders (their fixtures quote partial lists on purpose), and in
  // docs/maintainers each file's History (it quotes the lists as they were).
  const { RULE_FILES } = require(path.join(root, "cli", "commands.js"));
  const shippedTexts = (base) => {
    const ignored = fs.readFileSync(path.join(base, ".gitignore"), "utf8").split(/\r?\n/).map((l) => l.trim())
      .filter((l) => l && !/^[#!]/.test(l) && !/[*?[\\]/.test(l))
      .map((l) => ({ dir: l.endsWith("/"), anchored: /\/./.test(l.replace(/\/$/, "")) || l.startsWith("/"), p: l.replace(/^\/|\/$/g, "") }));
    const isIgnored = (rel, dir) => ignored.some((g) => (!g.dir || dir) && (g.anchored ? rel === g.p : path.posix.basename(rel) === g.p));
    const skipDirs = new Set(["examples", "evals", "mcp/tests", "cli/tests"]);
    const texts = [];
    const add = (rel) => {
      let t = fs.readFileSync(path.join(base, rel), "utf8");
      if (rel.startsWith("docs/maintainers/")) t = t.split(/\n## History\b/)[0];
      texts.push([rel, t]);
    };
    const walk = (dir) => {
      for (const e of fs.readdirSync(path.join(base, dir), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
        const rel = dir ? dir + "/" + e.name : e.name;
        if (e.name.startsWith(".") || isIgnored(rel, e.isDirectory())) continue;
        if (e.isDirectory()) { if (!skipDirs.has(rel)) walk(rel); }
        else if ((/\.(md|mdc)$/.test(e.name) && !/^CHANGELOG/.test(e.name)) || /\.js$/.test(e.name)) add(rel);
      }
    };
    walk("");
    for (const f of Object.values(RULE_FILES)) if (!texts.some(([rel]) => rel === f) && fs.existsSync(path.join(base, f))) add(f);
    return texts;
  };
  const gapFiles = (texts) => texts.flatMap(([rel, t]) => trackListRuns(t).filter((r) => r.missing.length).map(() => rel)).sort();

  { // --- the file set, on a planted tree: one gap list in every place, read only where the plugin ships text ---
    const GAP = "tdd · saas · ai · sec · privacy · dist · api · ui · obs · data";
    const base = path.join(tmp, "proj-ux05-tree");
    const put = (rel, text) => { fs.mkdirSync(path.dirname(path.join(base, rel)), { recursive: true }); fs.writeFileSync(path.join(base, rel), text); };
    put(".gitignore", "# local\nnode_modules/\ndist/\n/.specs/\nmcp/lib/spec.bundle.js\n*.log\n");
    put("README.md", "Tracks: core tdd saas ai sec privacy dist api ui obs data port.\n");
    const read = ["skills/s/a.md", "mcp/lib/engine/x.js", ".cursor/rules/dev-spec-driven.mdc", "docs/maintainers/t.md"];
    put("skills/s/a.md", "(" + GAP + ")\n");
    put("mcp/lib/engine/x.js", "// the tracks (" + GAP + ")\n");
    put(".cursor/rules/dev-spec-driven.mdc", "- " + GAP + "\n");
    put("docs/maintainers/t.md", "# T\n- " + GAP + "\n\n## History\n- **1.41** — the list was " + GAP + ".\n");
    for (const rel of ["dist/old/README.md", "mcp/lib/spec.bundle.js", ".specs/f/design.md", ".claude/worktrees/w/AGENTS.md", "node_modules/p/README.md",
      "examples/demo/README.md", "evals/e/README.md", "mcp/tests/01-x.js", "cli/tests/01-x.js", "CHANGELOG.md", "notes.txt"]) put(rel, "- " + GAP + "\n");
    const got = gapFiles(shippedTexts(base));
    all("1.42 UX-05: the guard's file set is a property — a planted gap list is read in a shipped text (skills/, the engine, a rule file of another tool, the notes before their History) and nowhere else (.gitignore's, hidden folders, examples/, evals/, the suites, CHANGELOG, History, not .md / .js) (got " + js(got) + ")", {
      exact: js(got) === js(read.slice().sort()),
    });
  }

  { // --- every text the plugin ships ---
    const texts = shippedTexts(root);
    const runs = texts.map(([rel, t]) => [rel, trackListRuns(t)]);
    const bad = runs.flatMap(([rel, rs]) => rs.filter((r) => r.missing.length).map((r) => rel + " missing " + r.missing.join(",") + ": " + r.run.slice(0, 90)));
    const read = (re) => runs.filter(([rel, rs]) => re.test(rel) && rs.length).map(([rel]) => rel);
    all("1.42 UX-05: every list of the built-in tracks in a shipped text names every track (" + runs.reduce((n, [, rs]) => n + rs.length, 0) + " runs in " + texts.length + " files; gaps: " + js(bad) + ")", {
      noGaps: bad.length === 0,
      // every kind of source is read: the prose, the rule files of other tools, the localized strings, the engine's code
      prose: read(/^(skills|commands)\//).length > 0 && read(/^docs\/maintainers\//).length > 0,
      ruleFiles: Object.values(RULE_FILES).every((f) => texts.some(([rel]) => rel === f)),
      i18n: read(/^mcp\/lib\/i18n\//).length >= 3,
      engine: read(/^mcp\/lib\/engine\//).length > 0,
      cli: texts.some(([rel]) => rel === "cli/commands.js") && texts.some(([rel]) => rel === "hooks/spec-hook.js") && texts.some(([rel]) => rel === "mcp/server.js"),
      noBundle: !texts.some(([rel]) => /spec\.bundle\.js$/.test(rel)) && !texts.some(([rel]) => /^(examples|evals|\.specs|mcp\/tests|cli\/tests)\//.test(rel)),
      many: texts.length >= 150,
    });
  }

  { // --- 1.42 UX-01: what an approval waits on is doctor's next gate, never readyToAdvance ---
    // readyToAdvance is "no fail anywhere" — a later phase's fail included (a +sec feature's design sections fail at
    // classification) —, so six texts that said "advance only on readyToAdvance" held approvals for a later phase's work.
    // nextGate is the next approval's own checks, a forecast: the approval call adds phase-order (an earlier phase changed
    // since its approval — nextGate ready, the approve refused), so no text may promise it: never "approve on nextGate",
    // "the next approval would pass" or "ready to approve" (in any language) — "fix what it refuses" is what holds. Nor "what the
    // next approval would refuse" (review 1, R1-SURF-09: spec_doctor's description, read by skill-less clients — nextGate is the
    // next gate's own checks; the approval adds phase order and roles).
    const texts = shippedTexts(root);
    const RE_HOLD = [/(?:advanc\w*|proceed)\W+(?:only\s+)?on\s+`?readyToAdvance/i, /one `readyToAdvance` verdict/i];
    const RE_PROMISE = [/approve\s+on\s+(?:its\s+)?`?nextGate/i, /next approval (?:would |will )?(?:pass|refuse)/i, /ready to approve|pronto para aprovar|listo para aprobar/i];
    const hits = texts.flatMap(([rel, t]) => RE_HOLD.concat(RE_PROMISE).filter((re) => re.test(t.replace(/\s+/g, " "))).map((re) => rel + " " + re.source));
    // The texts that SEND an agent to doctor before an approval / before advancing, by PROPERTY (review 1, R1-SURF-01: a list of
    // seven missed GEMINI.md's and the Copilot rule's "Run `dev-spec doctor` before advancing" — `rules gemini` / `rules copilot`
    // print them): every shipped .md / .mdc (the rule files of other tools included) is cut into sentences (a paragraph, a list
    // item or a table cell, split at ". " / "; " — a fenced line is read like any other), and a sentence that orders doctor at an
    // approval — "run / use / call … doctor … before advancing / an approval", "each / every phase boundary … run / use / call …
    // doctor", doctor directly followed by "first" / "before a phase advances" (only an inline `{…}` argument and a comma between),
    // "doctor … then the user's approval" / "then ask (the user) for (its / their) approval" — names the next gate (`nextGate` /
    // "next gate") in that same sentence. What the shapes hide: an order to doctor in another wording (another language, "check
    // with doctor", words between doctor and "first", "doctor, then re-approve"), and the engine's .js strings (review 3,
    // R3-TASKS-02: a fenced line IS read — change-management.md's loop is unread for its wording). Mutations listed before the
    // fixtures: N1 GEMINI.md's clause dropped · N2 the Copilot rule's · N3 commands/spec.md's · N4 the "run … before" shape
    // dropped · N5 the next gate read in the whole file, not the sentence.
    const units = (t) => t.replace(/\r\n/g, "\n").split(/\n\s*\n|\n(?=\s*(?:[-*]|\d+\.)\s)|\|/).flatMap((p) => p.replace(/\s+/g, " ").split(/(?<=[.;])\s+(?=[A-Z0-9`*(_[-])/));
    const D = "(?:spec_doctor|/spec-doctor|\\bdoctor)\\b", SS = "(?:(?!\\.\\s).)"; // doctor on any surface · a character of the same sentence
    const MOMENT = "(?:advanc\\w*|a phase advances|approving|(?:an?|each|the next|the|its) approval)\\b";
    const SENDS = new RegExp([
      "\\b(?:run|use|call)\\b" + SS + "{0,100}" + D + SS + "{0,100}\\bbefore\\s+" + MOMENT,
      "\\b(?:each|every) phase boundary\\b" + SS + "{0,60}\\b(?:run|use|call)\\b" + SS + "{0,60}" + D,
      D + "[^`\\s]*`?(?:\\s*\\{[^}]*\\}`?)?,?\\s+(?:before\\s+" + MOMENT + "|first\\b)",
      D + SS + "{0,80}\\bthen\\s+(?:the user's approval|ask (?:the user\\s+)?for (?:its\\s+|their\\s+)?approval)\\b",
    ].join("|"), "i");
    const NAMED = /`nextGate`|next gate/i;
    const sends = (t) => units(t).filter((s) => SENDS.test(s)).map((s) => ({ s: s.trim(), named: NAMED.test(s) }));
    const shapes = [ // [label, text, sentences sent, named]
      ["the parent's GEMINI.md", "  Mandatory design sections must be filled. Run `dev-spec doctor <feature>` before advancing.\n- Approvals are the user's: run", 1, 0],
      ["the parent's Copilot rule over a line break", "Every task carries `_Verify: <command>_`. Run `dev-spec doctor`\n  before advancing a phase.\n- Approvals", 1, 0],
      ["the cursor rule (a path's dot is no sentence end)", "Run `node cli/dev-spec.js doctor <feature>` before advancing a phase; fix what its next gate refuses (a later phase's fail waits).", 1, 1],
      ["AGENTS.md's phase boundary", "At each phase boundary run `dev-spec doctor <feature>` and fix what its next gate refuses.", 1, 1],
      ["SKILL.md's gate line", "`spec_doctor` before a phase advances: fix what its `nextGate` refuses.", 1, 1],
      ["/approve's first step", "1. `spec_doctor {name}` first — show the verdict and its `nextGate` (with `--through`, fix what each gate up to that phase refuses: `nextGate` is only the first). No phase given?", 1, 1],
      ["/spec's phases, unnamed", "**The phases** (each one: fill the artifact, `spec_doctor`, then the user's approval):", 1, 0],
      ["the next gate in ANOTHER sentence is not this one's (N5)", "Run `dev-spec doctor` before advancing a phase. The next gate is in the result.", 1, 0],
      ["doctor that warns is no order", "a content hash each — past them doctor warns; a `feature protect` run before the approval doesn't replace it", 0, 0],
      ["a README cell", "| `/spec-doctor [--deep]` | Ready to advance? `--deep` adds fresh reviewers |", 0, 0],
    ];
    const shapeGot = shapes.map(([, t]) => { const r = sends(t); return [r.length, r.filter((x) => x.named).length]; });
    all("1.42 review 1 (R1-SURF-01): the reader of 'a sentence that sends an agent to doctor before an approval', on real shapes — the run / boundary / first / then orders read, the next gate read in that sentence only; a doctor that warns and a README cell are none (got " + js(shapeGot) + ")",
      Object.fromEntries(shapes.map(([label, , n, k], i) => [label, () => js(shapeGot[i]) === js([n, k])])));
    const docTexts = texts.filter(([rel]) => /\.(md|mdc)$/.test(rel));
    const sent = docTexts.flatMap(([rel, t]) => sends(t).map((x) => ({ rel, ...x })));
    const unnamed = sent.filter((x) => !x.named).map((x) => x.rel + " :: " + x.s.slice(0, 120));
    all("1.42 UX-01: no shipped text holds an approval on readyToAdvance or promises one on nextGate; every shipped sentence of the four shapes read (run / use / call … doctor … before advancing / an approval, each / every phase boundary … run / use / call … doctor, doctor directly followed by first / before a phase advances, doctor … then the user's approval / then ask for approval) names its next gate (hits: " + js(hits) + "; " + sent.length + " sentences in " +
      new Set(sent.map((x) => x.rel)).size + " texts; unnamed: " + js(unnamed) + ")", {
      noHold: hits.length === 0,
      named: unnamed.length === 0,
      // the property reads every kind of text that sends one: a rule file of another tool, the skill, a command
      read: sent.some((x) => Object.values(RULE_FILES).includes(x.rel)) && sent.some((x) => x.rel.startsWith("skills/")) && sent.some((x) => x.rel.startsWith("commands/")) && sent.length >= 5,
    });
    // Review 2 (R2-TASKS-01): the shapes are not the property — seven shipped sentences of other wordings (a pipeline, "doctor,
    // and — on the user's yes — approve"), plus change-management.md's arrow loop (a code block's line, unread for its wording),
    // sent an agent to doctor before an approval and named no next gate; four of them are MCP prompts a skill-less client gets. Each now carries the clause, pinned here one by one; the reader does
    // NOT read them (the narrowed claim of the row above and of gates-and-approvals.md — a new sentence of another wording is
    // not caught). Mutations listed before the fixtures: Q1 … Q8 each sentence's clause dropped.
    const byRel = Object.fromEntries(docTexts.map(([rel, t]) => [rel, t.replace(/\s+/g, " ")]));
    const pinned = [
      ["commands/clarify.md", "Then `spec_clarify` and `ears_validate` again, `spec_doctor` (fix what its next gate refuses), and — on the user's explicit yes — record the requirements approval with `spec_approve`"],
      ["commands/spec-change.md", "Then update what the change reaches, `spec_doctor` (fix what its next gate refuses), and — on the user's yes — re-approve each changed phase with `spec_approve`."],
      // R3-TASKS-01: the three that ask for several approvals at once (`spec_approve {through: "tasks"}`) name each gate up to the last
      // one asked — nextGate is only the first pending gate, and the fast-forward stops at the first refusal after the user's yes
      ["commands/spec-tour.md", "5. **Approve** — `spec_doctor` (fix what each gate up to tasks refuses — `nextGate` is only the first), show the plan, and record it with `spec_approve {name, through: \"tasks\"}`"],
      ["commands/spec-bugfix.md", "run `spec_doctor` and fix what each gate up to tasks refuses (`nextGate` is only the first), then present the reproduction, the root cause with its evidence and the fix you propose — and wait."],
      ["skills/dev-spec-driven/references/bugfix.md", "run `spec_doctor` (fix what each gate up to tasks refuses — `nextGate` is only the first), and present the reproduction, the root cause and its evidence for the approvals (requirements, design = `bug.md`, test-plan, tasks)"],
      ["AGENTS.md", "Each phase: fill the scaffold, `dev-spec doctor` (fix what its next gate refuses), present it, and record the user's yes."],
      ["skills/dev-spec-driven/SKILL.md", "→ fill → `spec_doctor` (fix what its next gate refuses) → present → the user's yes → `spec_approve`."],
      ["skills/dev-spec-driven/references/change-management.md", "→ spec_doctor (fix what its next gate refuses), then re-approve each changed phase (a new snapshot)"],
      // 1.43 B7(c): /approve's `--through` asks for several gates at once too — its first step (read by the shapes for its next
      // gate) names each gate up to that phase; this clause carries no doctor, so the shapes never read it: pinned here
      ["commands/approve.md", "(with `--through`, fix what each gate up to that phase refuses: `nextGate` is only the first)"],
    ];
    all("1.42 reviews 2-3 (R2-TASKS-01, R3-TASKS-01): the eight sentences of other wordings that send an agent to doctor before an approval name the gates it waits on — its next gate, or each gate up to tasks where /spec-tour, /spec-bugfix and bugfix.md ask for several approvals at once (1.43 B7c: and up to its phase for /approve's --through) — pinned one by one, none of them read by the four shapes (the documented limit)",
      Object.fromEntries(pinned.map(([rel, s]) => [rel, () => (byRel[rel] || "").includes(s) && sends(s).length === 0])));
  }

  // The code's language (1.43; 1.44 LANGX). The user's precedence for code comments AND identifiers: what the user asks → the
  // project's own convention → English — whatever the spec's language; text users see that lives in code follows the product.
  const shippedMd = shippedTexts(root).filter(([rel]) => /\.mdc?$/.test(rel)).map(([rel, t]) => [rel, t.replace(/\r\n/g, "\n")]);

  { // --- P8 (LANG-09): every shipped block of naming advice names the code's language in the same block ---
    // A Portuguese glossary's *Fatura* is `invoice` in English code: "names from the domain and the glossary" with no word on the
    // code's language read as "write the glossary's word as it is", so a PT spec gave PT identifiers in an English codebase. A
    // property over shippedTexts' .md / .mdc (never a list of files): each block — a list item or a paragraph — that gives naming
    // advice names the code's language in that block. It holds PHRASINGS: the naming grammar is four wordings (names (come) from
    // the domain / glossary, the domain's word(s), the terms come from `glossary.md`, names things the way the product does) — a
    // naming sentence worded otherwise ("call things what the business calls them") is not read. The blocks it reads are pinned
    // EXACTLY, per text (1.44 fix round 1, R1-LANGX-04: a floor of ≥ 5 let one of six be reworded out of the phrasings with its
    // clause dropped): a new naming block, or one reworded away, fails here, loud — update SET with the reason. A block names the
    // code's language only by a mention no negator stands before ("(never the code language)" is not one, nor — fix round 2,
    // R2-DSD-05 — "(whatever the code language)" / "regardless of the code's language"; "is not the code's language, so
    // translate" is refused too, a stated limit: phrasings, not meaning). The brief's glossary
    // intro says "use these words" — 15-quality-code-language.js CL15's. The proper-name carve-out (*Multibanco*, *Pix* keep
    // their own) lives only in code-reuse-and-quality.md's Naming: pinned, as is its "One word per concept" (R1-LANGX-07: a
    // concept's one term in the prose, its one name in the code in the code's language — never the spec's word copied into
    // code). Mutations listed before the fixtures: ML1 … ML6 each block's clause reverted, MX2 the proper-name sentence dropped,
    // L4a the implementer's clause negated, L4b the simplifier's naming line reworded out, L7a "One word"'s scope dropped.
    const NAMING = /\bnames? (?:come )?from the (?:domain|glossary)\b|\bdomain's words?\b|\bterms come from `glossary\.md`|\bnames things the way the product does\b/i;
    const CODE_LANG = /(?<!\b(?:never|not|nor|no|whatever|regardless of)(?: in)? the )\bcode(?:'s)? language\b/i;
    const SET = { "agents/spec-implementer.md": 1, "agents/spec-reviewer.md": 1, "agents/spec-simplifier.md": 1, "skills/dev-spec-driven/references/code-reuse-and-quality.md": 2, "skills/dev-spec-driven/references/steering-templates.md": 1 };
    const blocks = (t) => t.split(/\n(?=[ \t]*(?:[-*+]|\d+\.)[ \t])|\n[ \t]*\n/).map((b) => b.replace(/\s+/g, " ").trim());
    const seen = {}, bad = [];
    for (const [rel, t] of shippedMd) for (const b of blocks(t)) if (NAMING.test(b)) { seen[rel] = (seen[rel] || 0) + 1; if (!CODE_LANG.test(b)) bad.push(rel + " :: " + b.slice(0, 110)); }
    const reuse = (shippedMd.find(([rel]) => rel === "skills/dev-spec-driven/references/code-reuse-and-quality.md") || [null, ""])[1];
    const naming = blocks(reuse).find((b) => b.startsWith("- **Say what it does or holds**")) || "";
    const oneWord = blocks(reuse).find((b) => b.startsWith("- **One word per concept**")) || "";
    all("1.44 LANGX P8 (LANG-09; fix round 1, R1-LANGX-04 / 07): every shipped block of naming advice (names from the domain / the glossary, the domain's word, the terms from glossary.md, names things the way the product does) names the code's language in the same block, never only to negate it; the blocks read are exactly " + js(SET) + "; code-reuse-and-quality.md's Naming: a Portuguese glossary's *Fatura* is `invoice` in English code, a proper name keeps its own, one word per concept — the code's name in the code's language (seen " + js(seen) + "; bad: " + js(bad) + ")", {
      named: bad.length === 0,
      seen: js(Object.entries(seen).sort()) === js(Object.entries(SET).sort()),
      naming: naming.includes("are written in the code's language (`tech.md`'s `_Code language:_`), whatever the glossary's: a Portuguese glossary's *Fatura* is `invoice` in English code"),
      properName: naming.includes("a proper name (a product, a payment scheme: *Multibanco*, *Pix*) keeps its own."),
      oneWord: oneWord.includes("one term in the prose and one name in the code, in the code's language"),
      negated: !CODE_LANG.test("names from the domain (never the code language)") && !CODE_LANG.test("not the code's language") && CODE_LANG.test("names from the domain, in the code's language, never the spec's") &&
        !CODE_LANG.test("names from the domain (whatever the code language)") && !CODE_LANG.test("regardless of the code's language"), // fix round 2, R2-DSD-05: a polarity flip
    });
  }

  { // --- P7' (moved from 17-docs.js P7 — 1.43 fix round 1, R1-LANG-02; widened in 1.44, R2-LANG-02): the spec's language is
    // never stated as an EXCLUSION — "never the spec's language" read "follow Portuguese … never the spec's (Portuguese)" for a PT
    // team that records Portuguese; only the non-exclusion form ("whatever the spec's language"). What it reads: every .md / .mdc
    // of shippedTexts() (the suites' one reader of what ships — the READMEs, INSTALL, the notes before their History; its .js are
    // code, where a comment explaining the rule would be a false hit), and every leaf of msg(l) and brief(l), l ∈ en / pt / es /
    // pt-BR: a string as it is, a FUNCTION called with 03-languages.js pD1's `probes` (copied from there: the suites' argument
    // shapes for "call every message"), every string of its result collected to depth 4. The predicate is a negator grammar — EN
    // never / not / nor / no / rather than / instead of (in) the (brief's or the / feature's or the) spec's (language); PT nunca /
    // não / nem / em vez do / da (o / a / no / na / em) idioma / língua da / do spec / brief / feature; ES nunca / no / ni / en
    // lugar / vez del / de la (el / en el / en) idioma / lengua del / de la spec / brief / feature (fix round 2, R2-DSD-05: the
    // other connectors, ES's feature noun): PHRASINGS, not meaning ("never switch the spec's language" — clarify.md — is not one:
    // the negator must sit next to "the spec's"; nor are "never the language of the spec", a typographic ’, "the specification's"
    // / "da especificação": stated limits). Coverage is a COUNT, never a ratio (0.99 of 1,467 would let 10 more leaves go unread): per language more than
    // 1,000 function leaves and at most 4 that no probe renders — today the 4 that need a record argument, named in the label; a
    // refactor or a new message that leaves more unrendered fails here, loud. Nothing states an exclusion on 1.43, so no half can
    // fail there: the proof is the mutants (listed before the fixtures) — MU1 an EN function message, MU2 "not the spec's" in a
    // reference, MU3 a PT string, MU4 the README, MU6 a PT function message (pt and pt-BR), MU7 SKILL.md (a control), MU8 an ES
    // function message, MU9 a brief function, MU10 the note's positive form dropped, MX3 ten more unrendered leaves.
    // STATED LIMIT (1.44 fix round 3, R3-DSD-01 / 02: back to review 1's reading; 1.45 DSDL-1): pD1's shapes are four arguments
    // long, so text behind a function's 5th or later argument is never rendered HERE — the static row at the end of this block
    // reads its literals from the i18n source; what neither reading sees is a phrase split by any expression (an interpolation, a
    // ternary, a variable, a call) or assembled from two message keys. 46 functions per language declare such an argument (pt-BR's
    // derived wrappers declare none); 21 in EN and 19 in PT / ES / pt-BR hold text there, measured against copies padded to 9
    // arguments (uiUnjudged's `alone`, rtm.evidence's red run, metric.line …), 20 / 18 of them 1.43's. Fix rounds 1 and 2 padded
    // the shapes, then read the union of both: each moved the blind spot, and each guard of it (`arity`, `reach`) passed with a
    // branch unread — three rounds lost, so the padding, the union and both halves are gone. The one new 1.44 text the limit
    // hid, port.naHeld's renumbering branch (its 5th argument, `shared`), is rendered by the row below in every language, held
    // to the same WIDE. (R1-LANGX-02) The texts the
    // engine WRITES are read too — the steering stubs (tech.md's, the one template that states the rule in every language), the
    // scaffolds, the track blocks: templateCorpus(), the engine's own render of every built-in text (the placeholder corpus's
    // source), per language, rendered now (never the committed corpus file, a rebuild behind). (R1-LANGX-03) The grammar takes
    // the near forms — EN "the spec language" (no 's: " language" then required, so "the code, not the spec, decides" stays no
    // hit), the PT / ES plurals ("das specs", "de las specs") — `grammar` pins them and the non-exclusions. Mutations listed
    // before the fixtures: L2a / L2b the PT / EN tech.md stub label gains an exclusion, L2c an EN template line does, L3a–c the
    // README near forms; (fix round 2) U1 / U8 naHeld's runnable branch (EN / PT), U2 uiUnjudged's; (fix round 3) N1–N3
    // naHeld's renumbering branch (EN / PT / ES: the row below), N4 / N5 that row's 5th argument / languages dropped.
    const I18 = require(path.join(root, "mcp", "lib", "i18n.js"));
    const E = require(path.join(root, "mcp", "lib", "engine", "index.js"));
    const probes = [["ARGA", "ARGB", "ARGC", "ARGD"], [2, 3, 4, 5], [["ARGA", "ARGB"], ["ARGC"], ["ARGD"], ["ARGE"]], [true, "ARGB", "ARGC", "ARGD"], [false, false, false, false]];
    const WIDE = /\b(?:never|not|nor|no|rather than|instead of)(?: in)? the (?:brief's (?:or the )?|feature's (?:or the )?)?spec(?:s?'s?(?: language)?| language)\b|\b(?:nunca|não|nem|em vez d[oa])(?: (?:o|a|no|na|em))? (?:idioma|l[ií]ngua) d[ao]s? (?:specs?|briefs?|features?)\b|\b(?:nunca|no|ni|en (?:lugar|vez) de(?:l| la))(?: (?:el|en el|en))? (?:idioma|lengua) de(?:l| la| las| los) (?:specs?|briefs?|features?)\b/i;
    const HITS = ["never the spec's language", "never the spec language", "not the specs' language", "nunca o idioma da spec", "nunca o idioma das specs", "nem na língua das features", "nunca el idioma de la spec", "nunca el idioma de las specs", "ni en el idioma de los briefs",
      "rather than the spec's language", "instead of the spec language", "em vez do idioma da spec", "en lugar del idioma de la spec", "nunca el idioma de la feature"]; // fix round 2, R2-DSD-05
    const MISSES = ["whatever the spec's language", "the code, not the spec, decides", "never switch the spec's language", "seja qual for o idioma da spec", "sea cual sea el idioma de la spec", "never the special-file",
      "instead of the spec, the code decides", "em vez de seguir o idioma da spec"];
    const rendered = (tree, at) => {
      const out = [], stat = { functions: 0, unrendered: [] };
      const collect = (x, p, d) => {
        if (d > 4) return;
        if (typeof x === "string") out.push([p, x]);
        else if (Array.isArray(x)) x.forEach((y) => collect(y, p, d + 1));
        else if (x && typeof x === "object" && !(x instanceof RegExp)) Object.values(x).forEach((y) => collect(y, p, d + 1));
      };
      const walk = (v, p, d) => {
        if (d > 9) return;
        if (typeof v === "string") return void out.push([p, v]);
        if (typeof v === "function") {
          stat.functions++;
          const before = out.length;
          for (const a of probes) { let r; try { r = v(...a); } catch { continue; } collect(r, p + "()", 0); }
          if (out.length === before) stat.unrendered.push(p);
          return;
        }
        if (Array.isArray(v)) return void v.forEach((x, k) => walk(x, p + "[" + k + "]", d + 1));
        if (v && typeof v === "object" && !(v instanceof RegExp)) for (const k of Object.keys(v)) walk(v[k], p + "." + k, d + 1);
      };
      walk(tree, at, 0);
      return { out, stat };
    };
    const exclMd = shippedMd.filter(([, t]) => WIDE.test(t.replace(/\s+/g, " "))).map(([rel]) => rel);
    const exclMsg = [], cover = {};
    for (const l of ["en", "pt", "es", "pt-BR"]) {
      const m = rendered(I18.msg(l), "msg"), b = rendered(I18.brief(l), "brief");
      cover[l] = { functions: m.stat.functions + b.stat.functions, unrendered: m.stat.unrendered.concat(b.stat.unrendered) };
      for (const [p, s] of m.out.concat(b.out)) if (WIDE.test(s)) exclMsg.push(l + ":" + p);
    }
    const msgHits = [...new Set(exclMsg)];
    const tpl =Object.fromEntries(["en", "pt", "es", "pt-BR"].map((l) => {
      const texts = E.templateCorpus([l]);
      return [l, { n: texts.length, stub: texts.includes(I18.steeringStub("tech.md", l)), hits: texts.filter((t) => WIDE.test(t.replace(/\s+/g, " "))).map((t) => t.slice(0, 60)) }];
    }));
    all("1.44 LANGX P7' (1.43 P7 moved and widened, R2-LANG-02; fix round 1, R1-LANGX-02 / 03; fix round 3, R3-DSD-01 / 02): no shipped text (shippedTexts' .md / .mdc), no text the engine writes (templateCorpus: the steering stubs, the scaffolds) nor rendered message (msg + brief, EN / PT / ES / pt-BR, every function called with pD1's four-argument probes — text behind a 5th argument is not rendered, the stated limit) states the spec's language as an exclusion (a negator next to \"the spec's\" / \"the spec language\" / \"idioma da(s) spec(s)\" / \"idioma de la(s) spec(s)\") — the non-exclusion form only (\"whatever the spec's language\"); per language > 1,000 function leaves and at most 4 unrendered, > 300 templates with tech.md's stub among them (got " +
      js({ files: shippedMd.length, exclMd, exclMsg: msgHits.slice(0, 8), cover: Object.fromEntries(Object.entries(cover).map(([l, c]) => [l, [c.functions, c.unrendered]])), tpl }) + ")", {
      files: shippedMd.length >= 90 && exclMd.length === 0,
      messages: msgHits.length === 0,
      templates: Object.values(tpl).every((t) => t.n > 300 && t.stub && t.hits.length === 0),
      grammar: HITS.every((s) => WIDE.test(s)) && !MISSES.some((s) => WIDE.test(s)),
      coverage: Object.values(cover).length === 4 && Object.values(cover).every((c) => c.functions > 1000 && c.unrendered.length <= 4),
      nonExclusion: /whatever the spec's language/.test(I18.msg("en").codeLanguageNote || "") && /seja qual for o idioma da spec/.test(I18.msg("pt").codeLanguageNote || "") && /sea cual sea el idioma de la spec/.test(I18.msg("es").codeLanguageNote || ""),
    });
    // (fix round 3, R3-DSD-01) the one new 1.44 text behind a 5th argument, which P7''s four-argument probes never render:
    // port.naHeld's renumbering branch (`shared`, how many tasks carry the anchor's number), every language, P7''s own WIDE.
    const held = Object.fromEntries(["en", "pt", "es", "pt-BR"].map((l) => [l, I18.msg(l).port.naHeld(2, 1, "ARGC", true, 3)]));
    all("1.44 fix round 3 (R3-DSD-01): port.naHeld's renumbering branch — its 5th argument, the one new 1.44 text P7''s four-argument probes do not render — states no exclusion of the spec's language (P7''s WIDE) in EN / PT / ES / pt-BR (got " +
      js(Object.values(held).map((s) => s.slice(150, 260))) + ")", {
      branch: /but 3 tasks are numbered 1, /.test(held.en) && /mas há 3 tarefas com o número 1, /.test(held.pt) && /pero hay 3 tareas con el número 1, /.test(held.es) &&
        /mas há 3 tarefas com o número 1, /.test(held["pt-BR"]) && held["pt-BR"] !== held.pt && Object.values(held).every((s) => s.includes("doctor: duplicate-tasks") && s.includes("(/approve ARGC tasks)")),
      clean: Object.values(held).every((s) => !WIDE.test(s)),
    });
    // (1.45 DSDL-1) P7''s STATIC half: WIDE over the i18n SOURCE — every .js of mcp/lib/i18n/ (readdir: a file added there is read
    // the day it lands), each read as a literal renders (adjacent "…" + "…" joined, \' \" \` unescaped, \n \t \r a blank, blanks
    // collapsed), and PT's source through toPtBr (pt-BR is derived). Every branch's literal text is in the source whatever argument
    // reaches it, so the 5th-argument limit above narrows to a phrase split by ANY expression — an interpolation (`never the
    // ${x}'s language`), a ternary (`"never the " + (a ? "spec's language" : "…")`), a variable, a call (`[…].join(" ")`) — or
    // assembled from two message keys: stated (`MISS` pins two of them, so a reading that starts to see them is a deliberate change).
    // A `\u` escape or a typographic ’ is not read either (WIDE's own stated limit). It is not a JavaScript tokenizer: it reads the
    // whole file, comments included, so a lexer bug cannot hide a literal (over-reading is louder only); a comment in those files
    // that states the exclusion counts too (none today) — reword it to the non-exclusion form. The rows above are unchanged: a
    // union, never quieter than 1.44. `read`: the reading reaches each base language's file (an exact presence check, never a size
    // floor) and two texts behind a 5th / 6th argument; `shapes`: the normalization's hostile shapes are read, its stated misses are
    // not. Mutations listed before the fixtures: P1alone / N1 / PTalone / P1aloneKeep an exclusion behind a 5th / 6th argument
    // (EN, EN, PT, EN with the pinned text kept), PB1 a pt-BR-only phrase (a pt-br.js override); SM1 the `source` half dropped (P1alone
    // survives), SM2 readdir → ["en.js"] (`read`), SM3 the toPtBr pass dropped (PB1 survives), SM4–SM6 one normalization step
    // dropped each (concat, escQuote, escNl), SM7 a normalization that empties the text (`read`), SM8 a normalization that joins a
    // ternary's branch (the `ternary` MISS).
    const BSL = String.fromCharCode(92);
    const JOIN = new RegExp("[\"'`]\\s*\\+\\s*[\"'`]", "g"), ESC_Q = new RegExp(BSL + BSL + "([\"'`])", "g"), ESC_WS = new RegExp(BSL + BSL + "[ntr]", "g");
    const asRendered = (t) => t.replace(/\r\n/g, "\n").replace(JOIN, "").replace(ESC_Q, "$1").replace(ESC_WS, " ").replace(/\s+/g, " ");
    const i18nDir = path.join(root, "mcp", "lib", "i18n");
    const srcFiles = fs.readdirSync(i18nDir).filter((f) => f.endsWith(".js")).sort();
    const src = Object.fromEntries(srcFiles.map((f) => [f, asRendered(fs.readFileSync(path.join(i18nDir, f), "utf8"))]));
    const srcHits = Object.entries(src).flatMap(([f, t]) => (f === "pt.js" ? [[f, t], ["pt.js → pt-BR", I18.toPtBr(t)]] : [[f, t]]))
      .flatMap(([f, t]) => (t.match(new RegExp(WIDE.source, "gi")) || []).map((x) => f + ": " + x));
    const SHAPES = { concat: "x(\"never the \" +\n      \"spec's language\")", escQuote: "'never the spec" + BSL + "'s language'", escNl: "\"never the" + BSL + "nspec's language\"" };
    const MISS = { interp: "`never the ${\"spec\"}'s language`", ternary: "\"never the \" + (a ? \"spec's language\" : \"\")" };
    all("1.45 DSDL-1: P7''s static half — no i18n source (every .js of mcp/lib/i18n/, read as a literal renders; PT through toPtBr) states the spec's language as an exclusion (P7''s WIDE), whatever argument a branch sits behind; the reading reaches each base language's file, uiUnjudged's 6th-argument text and naHeld's 5th; a phrase split by a concatenation, an escaped quote or an escaped line break is read; one split by any expression (an interpolation, a ternary, a variable, a call) or assembled from two keys is not (the stated limit) (got " +
      js({ files: srcFiles, hits: srcHits.slice(0, 8) }) + ")", {
      source: srcHits.length === 0,
      read: I18.BASE_LANGS.every((l) => srcFiles.includes(l + ".js")) && src["en.js"].includes("alone is longer than") && src["en.js"].includes("but ${shared} tasks are numbered"),
      shapes: Object.values(SHAPES).every((s) => WIDE.test(asRendered(s))) && !Object.values(MISS).some((s) => WIDE.test(asRendered(s))),
    });
  }
};
