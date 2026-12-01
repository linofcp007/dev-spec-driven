"use strict";
// Spec quality — the code's language (1.43): steering/tech.md's `_Code language: <value>_` marker (the stub's slot line, the reader
// codeLanguageOf), the ask (`codeLanguageNote`: spec_init when it created steering, spec_create for a NEW feature of every kind,
// spec_import) and the brief's `**Code language:**` line. "Not recorded" is doctor's own template reading of the marker's LINE — a
// differential on the same bytes (CL10). Every row was written from a mutation of the rule it names (the list came first): each
// holds a half that fails without it.

const fs = require("fs");
const path = require("path");

exports.run = async ({ ok, all, skip, S, rpc, payload, tmp, require, __dirname }) => {
  const js = (v) => JSON.stringify(v);
  const E = require(path.join(__dirname, "lib", "engine", "index.js"));
  const I = require(path.join(__dirname, "lib", "i18n.js"));
  // (a parent without them: a sentinel — every row then fails on its own, none throws)
  const NOTE = (l) => String(I.msg(l).codeLanguageNote || "(none before 1.43)");
  const BL = (l, value, line) => (typeof I.brief(l).codeLanguage === "function" ? I.brief(l).codeLanguage(value, line) : "(none before 1.43)");
  const LANGS = ["en", "pt", "es", "pt-BR"];
  const TECH = path.join(".specs", "steering", "tech.md");
  const write = (p, rel, text) => { const f = path.join(p, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
  // the reader (a function only from 1.43 on — before, every row below reads `undefined`, never null)
  const reader = (p) => (typeof E.codeLanguageOf === "function" ? E.codeLanguageOf(p) : undefined);
  const techOnly = (p, text) => write(p, TECH, text);
  // doctor's steering reading of the same bytes: tech.md listed as a template (scaffold.js steeringPlaceholders — doctor's `steering`)
  const doctorLists = (p) => E.steeringPlaceholders(path.join(p, ".specs")).some((s) => s.file === "tech.md");
  const slotLine = (l) => I.steeringStub("tech.md", l).split("\n").find((x) => x.includes("_Code language:"));
  let n = 0;
  const proj = (tag) => path.join(tmp, "proj-codelang-" + tag + "-" + (++n));

  // --- CL1: the stub (EN / PT / ES / pt-BR): a slot line, never bare; EN's "Programming language"; doctor counts tech.md 8 --------
  {
    const rows = LANGS.map((l) => {
      const p = proj("stub-" + l);
      S.initProject(p, ["core"], l);
      const st = E.steeringPlaceholders(path.join(p, ".specs")).find((s) => s.file === "tech.md");
      // F2: the slot line ALONE is a placeholder to doctor and "not recorded" to the reader (a bare `[]` would read as recorded)
      const q = proj("slot-" + l);
      techOnly(q, "# Tech\n\n" + slotLine(l) + "\n");
      return { l, slot: slotLine(l) || null, count: st && st.placeholders, alone: doctorLists(q), read: reader(q) };
    });
    const en = I.steeringStub("tech.md", "en");
    all("1.43 code language: the tech.md stub of every language (EN / PT / ES / pt-BR) holds a `_Code language: [<slot>]_` line under Conventions — its slot never bare, the line alone a placeholder to doctor AND not recorded to the reader; a fresh init's doctor counts tech.md 8; EN reads \"Programming language /\" (got " + js(rows) + ")", {
      ...Object.fromEntries(rows.map((r) => [r.l + " slot", !!r.slot && /_Code language: \[[^\]\s][^\]]*\]_$/.test(r.slot)])),
      ...Object.fromEntries(rows.map((r) => [r.l + " count 8", r.count === 8])),
      ...Object.fromEntries(rows.map((r) => [r.l + " alone: doctor template, reader null", r.alone === true && r.read === null])),
      programming: /\n- Programming language \/ formatting \/ test runner \/ migrations \/ commit format: \[\]\n/.test(en) && !/\n- Language \//.test(en),
      ptBr: /usuário/.test(slotLine("pt-BR") || "") && !/utilizador/.test(slotLine("pt-BR") || ""),
    });
  }

  // --- CL2: spec_init that created steering asks (localized), its re-run does not --------------------------------------------------
  {
    const rows = ["en", "pt", "es"].map((l) => {
      const p = proj("init-" + l);
      const a = S.initProject(p, ["core"], l);
      const b = S.initProject(p, ["core"], l); // a re-init (/spec-setup guard|checks…): nothing created
      return { l, first: a.codeLanguageNote, created: a.created.length, again: b.created.length, second: Object.prototype.hasOwnProperty.call(b, "codeLanguageNote") };
    });
    all("1.43 code language: spec_init that created steering returns codeLanguageNote in the project's language (EN / PT / ES differ, each names `_Code language:_` and tech.md, no CLI line); the re-init that created nothing returns none (got " + js(rows.map((r) => [r.l, String(r.first).slice(0, 60), r.again, r.second])) + ")", {
      ...Object.fromEntries(rows.map((r) => [r.l + " note", r.first === NOTE(r.l) && r.created > 0 && String(r.first).includes("`_Code language:_`") && String(r.first).includes(".specs/steering/tech.md") && !/dev-spec /.test(r.first)])),
      localized: NOTE("pt") !== NOTE("en") && NOTE("es") !== NOTE("en") && NOTE("pt") !== NOTE("es"),
      ...Object.fromEntries(rows.map((r) => [r.l + " re-run", r.again === 0 && r.second === false])),
    });
  }

  // --- CL4: recorded → no note anywhere (init that creates the rest, create, import), the brief quotes it; unrecorded → the note ----
  {
    const p = proj("recorded");
    techOnly(p, "# Tech\n\n## Conventions\n- Code comments and identifiers: _Code language: comments Portuguese, identifiers English_\n");
    const init = S.initProject(p, ["core"], "en"); // tech.md kept (create-only), the rest created
    const cr = S.createFeature(p, "Recorded", ["core"], "x", undefined, "en");
    write(p, path.join(".specs", "recorded", "tasks.md"), "# Tasks\n\n- [ ] 1. Do it\n  - _Implements: src/a.js_\n");
    const br = S.taskBrief(p, "recorded", 1);
    const imp = S.importSpec(p, "plan", null, { text: "# Recorded import\n\n## Steps\n\n- [ ] Do one thing\n" });
    const q = proj("unrecorded");
    const init0 = S.initProject(q, ["core"], "en");
    const cr0 = S.createFeature(q, "Unrecorded", ["core"], "x", undefined, "en");
    all("1.43 code language: tech.md records `_Code language:_` → spec_init (creating the other files), spec_create and spec_import return no codeLanguageNote and the brief quotes the value with its line; unrecorded → init and create return it (got " +
      js({ init: init.created, initNote: !!init.codeLanguageNote, cr: !!cr.codeLanguageNote, imp: [imp.ok, !!imp.codeLanguageNote], line: (String(br.brief).match(/\*\*Code language:\*\*[^\n]*/) || [])[0], init0: !!init0.codeLanguageNote, cr0: !!cr0.codeLanguageNote }) + ")", {
      unrecordedInit: init0.codeLanguageNote === NOTE("en"),
      unrecordedCreate: cr0.codeLanguageNote === NOTE("en"),
      initCreatedOthers: init.created.length > 0 && !init.created.includes("tech.md") && !("codeLanguageNote" in init),
      create: cr.ok === true && !("codeLanguageNote" in cr),
      import: imp.ok === true && !("codeLanguageNote" in imp),
      brief: br.ok === true && String(br.brief).includes(BL("en", "comments Portuguese, identifiers English", 4)),
    });
  }

  // --- CL5: the reader's edges (one tech.md each) -------------------------------------------------------------------------------
  {
    const p = proj("edges");
    const at = (body) => { techOnly(p, "# Tech\n\n" + body + "\n"); return reader(p); };
    const r = {
      fenced: at("```\n- _Code language: English_\n```"),
      commented: at("<!-- - _Code language: English_ -->"),
      backticked: at("- `_Code language: English_`"),
      empty: at("- _Code language:_"),
      tbd: at("- _Code language: [TBD]_"),
      star: at("- *Code language: Español*"),
      lower: at("- _code language: english_"),
      bold: at("- **Code language:** English"),
      two: at("- _Code language: English_\n- _Code language: Portuguese_"),
      slotThenValue: at("- _Code language: [TBD]_\n- _Code language: Portuguese_"),
      long: at("- _Code language: " + "word ".repeat(100) + "_"),
      flat: at("- _Code language: comments\tPortuguese,  identifiers English_"),
      crlf: (() => { techOnly(p, "# Tech\r\n\r\n- _Code language: English_\r\n"); return reader(p); })(),
      none: (() => { fs.rmSync(path.join(p, TECH)); return reader(p); })(),
    };
    all("1.43 code language: the reader — a fenced, commented or backticked marker, an empty one, a `[TBD]` slot and a bold **Code language:** label are not recorded (null); `*…*` and a lower-case label are read; the FIRST recorded marker wins with its line (a slot line before it skipped); a value is one line (tabs, double spaces) cut at 200 characters (\"…\"); CRLF read; no tech.md → null (got " + js(r) + ")", {
      fenced: r.fenced === null, commented: r.commented === null, backticked: r.backticked === null, empty: r.empty === null, tbd: r.tbd === null, bold: r.bold === null,
      star: js(r.star) === js({ value: "Español", line: 3 }),
      lower: js(r.lower) === js({ value: "english", line: 3 }),
      two: js(r.two) === js({ value: "English", line: 3 }),
      slotThenValue: js(r.slotThenValue) === js({ value: "Portuguese", line: 4 }),
      long: !!r.long && r.long.value.length === 200 && r.long.value.endsWith("…") && r.long.value.startsWith("word word"),
      flat: !!r.flat && r.flat.value === "comments Portuguese, identifiers English",
      crlf: js(r.crlf) === js({ value: "English", line: 3 }),
      none: r.none === null,
    });
  }

  // --- CL6: spec_create asks for a NEW feature of every kind; a re-run (a track added mid-execution) never does -------------------
  {
    const p = proj("kinds");
    S.initProject(p, ["core"], "en");
    const feat = S.createFeature(p, "Plain", ["core"], "x", undefined, "en");
    const chg = S.createFeature(p, "Small", ["core"], "x", undefined, "en", undefined, { size: "xs" });
    const bug = S.createFeature(p, "Broken", ["core"], "x", undefined, "en", "bugfix");
    const spk = S.createFeature(p, "Probe", ["core"], "x", undefined, "en", "spike");
    const again = S.createFeature(p, "Plain", ["core", "tdd"], undefined, undefined, "en"); // the existing feature gets +tdd
    const same = S.createFeature(p, "Plain", ["core"], undefined, undefined, "en");
    const mcp = payload(await rpc("tools/call", { name: "spec_create", arguments: { name: "Over MCP", tracks: ["core"], projectDir: p } }));
    const kinds = { feat, chg, bug, spk };
    all("1.43 code language: spec_create returns codeLanguageNote for a new feature, change (xs), bugfix and spike (over MCP too) while nothing is recorded; re-running it on an existing feature — a track added, or nothing — returns none (got " +
      js({ kinds: Object.fromEntries(Object.entries(kinds).map(([k, v]) => [k, [v.kind || "feature", !!v.codeLanguageNote]])), again: [again.addedTracks, "codeLanguageNote" in again], same: "codeLanguageNote" in same, mcp: [mcp.ok, !!mcp.codeLanguageNote] }) + ")", {
      ...Object.fromEntries(Object.entries(kinds).map(([k, v]) => [k, v.ok === true && v.codeLanguageNote === NOTE("en")])),
      kindsAreKinds: chg.kind === "change" && bug.kind === "bugfix" && spk.kind === "spike",
      mcp: mcp.ok === true && mcp.codeLanguageNote === NOTE("en"),
      reCreateNewTrack: again.ok === true && js(again.addedTracks) === js(["tdd"]) && !("codeLanguageNote" in again),
      reCreateSame: same.ok === true && same.existed === true && !("codeLanguageNote" in same),
    });
  }

  // --- CL7: the brief's line — EN / PT / ES, the English label, the first line under the Global constraints heading ----------------
  {
    const rows = ["en", "pt", "es"].map((l) => {
      const p = proj("brief-" + l);
      S.initProject(p, ["core"], l);
      const text = fs.readFileSync(path.join(p, TECH), "utf8").replace(/_Code language: \[[^\]]*\]_/, "_Code language: English_");
      techOnly(p, text);
      const line = text.split("\n").findIndex((x) => x.includes("_Code language: English_")) + 1;
      const slug = S.createFeature(p, "Brief " + l, ["core"], "x", undefined, l).slug;
      write(p, path.join(".specs", slug, "tasks.md"), "# Tasks\n\n- [ ] 1. Do it\n  - _Implements: src/a.js_\n");
      const md = String(S.taskBrief(p, slug, 1).brief);
      // the same project with the slot back: no line at all
      techOnly(p, text.replace("_Code language: English_", "_Code language: [TBD]_"));
      const md0 = String(S.taskBrief(p, slug, 1).brief);
      return { l, line, md, md0 };
    });
    all("1.43 code language: the brief opens its Global constraints with `**Code language:** <value> (`.specs/steering/tech.md` L<n>) — …` in EN / PT / ES (the label English in all three, the rest localized), a blank line after it; none recorded → no Code language line (got " +
      js(rows.map((r) => [r.l, (r.md.match(/\*\*Code language:\*\*[^\n]*/) || [])[0], r.md0.includes("Code language")])) + ")", {
      ...Object.fromEntries(rows.map((r) => [r.l + " first line", r.line > 0 && r.md.includes(I.brief(r.l).steering + "\n" + BL(r.l, "English", r.line) + "\n")])),
      ...Object.fromEntries(rows.map((r) => [r.l + " English label", r.md.includes("\n**Code language:** English (`.specs/steering/tech.md` L" + r.line + ") — ")])),
      // fix round 1 (R1-LANG-06): a blank line after it, so the steering list (here: no constraints) is its own paragraph
      blankAfter: rows.every((r) => r.md.includes(BL(r.l, "English", r.line) + "\n\n" + I.brief(r.l).steeringRead + " ")),
      localized: BL("pt", "x", 1) !== BL("en", "x", 1) && BL("es", "x", 1) !== BL("en", "x", 1),
      ...Object.fromEntries(rows.map((r) => [r.l + " none", !r.md0.includes("**Code language:**")])),
    });
  }

  // --- CL7b: whatever tech.md's inclusion mode — a fileMatch matching nothing (no other steering), manual -------------------------
  {
    const out = {};
    for (const mode of ["fileMatch", "manual"]) {
      const p = proj("incl-" + mode);
      const slug = S.createFeature(p, "Scoped " + mode, ["core"], "x", undefined, "en").slug; // no spec_init: tech.md is the only steering
      write(p, path.join(".specs", slug, "tasks.md"), "# Tasks\n\n- [ ] 1. Do it\n  - _Implements: src/a.js_\n");
      const fm = mode === "fileMatch" ? "---\ninclusion: fileMatch\nfileMatchPattern: \"docs/nothing/**\"\n---\n" : "---\ninclusion: manual\n---\n";
      techOnly(p, fm + "# Tech\n\n- _Code language: English_\n");
      const r = S.taskBrief(p, slug, 1);
      out[mode] = { md: String(r.brief), included: r.steering && r.steering.included.map((s) => s.file), manual: r.steering && r.steering.manual };
    }
    const lineOf = (md) => (md.match(/\n## Global constraints\n(\*\*Code language:\*\*[^\n]*)/) || [])[1] || null;
    all("1.43 code language: the brief's Code language line is there whatever tech.md's front matter says — a fileMatch tech.md matching none of the task's files (the only steering: the section exists for the line alone) and a manual one (listed as available) (got " +
      js({ fileMatch: [lineOf(out.fileMatch.md), out.fileMatch.included, out.fileMatch.manual], manual: [lineOf(out.manual.md), out.manual.manual] }) + ")", {
      fileMatch: lineOf(out.fileMatch.md) === BL("en", "English", 7) && js(out.fileMatch.included) === "[]" && js(out.fileMatch.manual) === "[]",
      manual: lineOf(out.manual.md) === BL("en", "English", 6) && js(out.manual.manual) === js([".specs/steering/tech.md"]),
    });
  }

  // --- CL9: spec_import carries createFeature's note — none recorded: the note; recorded: none --------------------------------------
  {
    const plan = (t) => "# " + t + "\n\n## Steps\n\n- [ ] Do one thing\n";
    const p = proj("import");
    S.initProject(p, ["core"], "pt");
    const a = S.importSpec(p, "plan", null, { text: plan("Importado") });
    const dry = S.importSpec(p, "plan", null, { text: plan("Ensaio"), dryRun: true });
    const t = fs.readFileSync(path.join(p, TECH), "utf8").replace(/_Code language: \[[^\]]*\]_/, "_Code language: inglês_");
    techOnly(p, t);
    const b = S.importSpec(p, "plan", null, { text: plan("Depois") });
    all("1.43 code language: spec_import returns codeLanguageNote (the feature's language) while tech.md records none — a dry run too —, and none once recorded (got " + js([a.ok, a.codeLanguageNote && a.codeLanguageNote.slice(0, 40), dry.ok, !!dry.codeLanguageNote, b.ok, "codeLanguageNote" in b]) + ")", {
      unrecorded: a.ok === true && a.codeLanguageNote === NOTE("pt"),
      dryRun: dry.ok === true && dry.dryRun === true && dry.codeLanguageNote === NOTE("pt"),
      recorded: b.ok === true && !("codeLanguageNote" in b),
    });
  }

  // --- CL10: parity with doctor's steering check — a differential on the same bytes (lesson 7) -------------------------------------
  // "not recorded" (the reader's null) ⇔ doctor lists tech.md as a template, on a tech.md of `# Tech` + ONE marker line, for every value
  // shape — the four bare slots doctor reads as written (glued to the closing `_`) included. Declared stricter (not recorded while doctor
  // reads the file as written — it only repeats the ask, never quiets a check): the empty marker, an indented-code line and (INT, after
  // DSDBL's B5) a ``` inside a closed HTML comment before a `[TBD]` marker — doctor's template reading takes that ``` as an open fence
  // (B5: as the fence pass does), the reader's span scan sees the marker; with `English` both read it as written. Never the other way
  // for these shapes: a line doctor reads as a template is never recorded (the one stated exception, not pinned — a `-->` only inside
  // a code span after a `<!--` on the marker's line: templates-imports-exports.md → Scoped steering, R1-LANG-05).
  {
    const p = proj("parity");
    const values = ["English", "[]", "[ ]", "[…]", "[...]", "[TBD]", "English [TBD]", "[a definir]", "[por definir]", "[English]", "TBD",
      "`[English]`", "[x]", "English (see [glossary](glossary.md))", "comments Portuguese (pt-BR), identifiers English", ""];
    const FENCE = "`".repeat(3);
    const shapes = [...values.map((v) => ["value " + js(v), "- _Code language: " + v + "_"]),
      ...LANGS.map((l) => ["stub slot " + l, slotLine(l)]),
      ["indented English", "\n    - _Code language: English_"], ["indented [TBD]", "\n    - _Code language: [TBD]_"],
      ["comment-fence English", "<!--\n" + FENCE + "\n-->\n- _Code language: English_"], ["comment-fence [TBD]", "<!--\n" + FENCE + "\n-->\n- _Code language: [TBD]_"]];
    const STRICTER = new Set(["value \"\"", "indented English", "comment-fence [TBD]"]);
    const rows = shapes.map(([k, line]) => {
      techOnly(p, "# Tech\n\n" + line + "\n");
      const r = reader(p);
      return { k, notRecorded: r === null, doctor: doctorLists(p), value: r && r.value };
    });
    const disagree = rows.filter((x) => x.notRecorded !== x.doctor && !STRICTER.has(x.k));
    const wrongWay = rows.filter((x) => x.doctor && !x.notRecorded);
    const stricter = rows.filter((x) => STRICTER.has(x.k));
    const bare = rows.filter((x) => /^value "\[(?: |…|\.\.\.)?\]"$/.test(x.k));
    const cf = rows.find((x) => x.k === "comment-fence English") || {};
    all("1.43 code language CL10: the reader's \"not recorded\" is doctor's steering reading of the same bytes — every value shape and each language's stub slot agree; a template line is never recorded; the empty marker, an indented-code line and a `[TBD]` after a ``` inside a closed comment are the declared stricter cases (that comment shape with `English`: both read it as written); the bare `[]` / `[ ]` / `[…]` / `[...]` read as written by both (got " +
      js({ disagree, wrongWay: wrongWay.map((x) => x.k), stricter, bare: bare.map((x) => [x.k, x.value]), commentFence: cf }) + ")", {
      agree: disagree.length === 0 && rows.length === values.length + LANGS.length + 4,
      commentFence: cf.notRecorded === false && cf.doctor === false && cf.value === "English",
      neverWrongWay: wrongWay.length === 0,
      stricter: stricter.every((x) => x.notRecorded === true && x.doctor === false),
      bare: bare.length === 4 && bare.every((x) => x.doctor === false && x.value === x.k.slice(7, -1)),
      templatesSeen: rows.filter((x) => x.doctor).length >= 8,
    });
  }

  // --- CL12: the read gate — a linked .specs/steering/ reads absent: create asks even though the folder it points at records one -----
  {
    const p = proj("linked");
    S.initProject(p, ["core"], "en");
    const target = proj("linked-target");
    fs.mkdirSync(target, { recursive: true });
    fs.writeFileSync(path.join(target, "tech.md"), "# Tech\n\n- _Code language: English_\n");
    const steering = path.join(p, ".specs", "steering");
    fs.rmSync(steering, { recursive: true, force: true });
    let linked = false;
    try { fs.symlinkSync(target, steering, "junction"); linked = true; } catch { /* no link support */ }
    if (!linked) skip("1.43 code language: a linked .specs/steering/ reads absent (create's note fires)", "links not creatable here");
    else {
      const c = S.createFeature(p, "Through a link", ["core"], "x", undefined, "en");
      all("1.43 code language: a linked .specs/steering/ (a junction / symlink) is read as absent through the read gate — spec_create still asks although the folder it points at records `_Code language: English_` (got " + js([c.ok, !!c.codeLanguageNote, reader(p)]) + ")", {
        note: c.ok === true && c.codeLanguageNote === NOTE("en"),
        readerNull: reader(p) === null,
      });
    }
  }

  // --- CL13 (INT): the three surfaces of ONE reading, across LANG and GARDEN — a PT project (its spec in PT) with no code language:
  // spec_create's note, a brief with no Code language line, the garden's code-language advice item (spec_doctor {all: true}, its why in
  // PT); tech.md's stub slot then recorded (`_Code language: English_`, the regex CL7 / CL9 use) → all three change together ----------
  {
    const p = proj("cross");
    S.initProject(p, ["core"], "pt");
    const GW = (l) => (I.msg(l).garden && I.msg(l).garden.why) || {};
    const gardenOf = async () => payload(await rpc("tools/call", { name: "spec_doctor", arguments: { all: true, projectDir: p } }));
    const items = (g) => ((g && g.items) || []).filter((it) => it.code === "code-language");
    const tasks = (slug) => write(p, path.join(".specs", slug, "tasks.md"), "# Tarefas\n\n- [ ] 1. Fazer\n  - _Implements: src/a.js_\n");
    const c1 = S.createFeature(p, "Faturas", ["core"], "x", undefined, "pt");
    tasks(c1.slug);
    const br1 = String(S.taskBrief(p, c1.slug, 1).brief);
    const g1 = await gardenOf();
    const text = fs.readFileSync(path.join(p, TECH), "utf8").replace(/_Code language: \[[^\]]*\]_/, "_Code language: English_");
    techOnly(p, text);
    const line = text.split("\n").findIndex((x) => x.includes("_Code language: English_")) + 1;
    const c2 = S.createFeature(p, "Recibos", ["core"], "x", undefined, "pt");
    const br2 = String(S.taskBrief(p, c1.slug, 1).brief);
    const g2 = await gardenOf();
    all("1.43 code language CL13 (LANG × GARDEN): a PT project with no code language — spec_create's note (PT), no Code language line in the brief, the garden's code-language advice item with its PT why; `_Code language: English_` recorded in tech.md's slot → a new create carries no note, the brief opens its Global constraints with the line, the garden has no such item (got " +
      js({ before: [c1.ok, String(c1.codeLanguageNote).slice(0, 40), br1.includes("**Code language:**"), items(g1), g1.lang, g1.kinds && g1.kinds["code-language"]], line, after: [c2.ok, "codeLanguageNote" in c2, (br2.match(/\*\*Code language:\*\*[^\n]*/) || [])[0], items(g2)] }) + ")", {
      noteBefore: c1.ok === true && c1.lang === "pt" && c1.codeLanguageNote === NOTE("pt"),
      briefBefore: br1.length > 0 && !br1.includes("**Code language:**"),
      gardenBefore: g1.ok === true && g1.lang === "pt" && js(items(g1)) === js([{ tier: "advice", code: "code-language", file: ".specs/steering/tech.md", command: "/spec-adopt code-language" }]) &&
        typeof GW("pt")["code-language"] === "string" && GW("pt")["code-language"] !== GW("en")["code-language"] && js(g1.kinds["code-language"]) === js({ why: GW("pt")["code-language"] }),
      recorded: line > 0 && js(reader(p)) === js({ value: "English", line }),
      noteAfter: c2.ok === true && c2.existed !== true && !("codeLanguageNote" in c2),
      briefAfter: br2.includes(I.brief("pt").steering + "\n" + BL("pt", "English", line) + "\n"),
      gardenAfter: g2.ok === true && g2.features === 2 && !items(g2).length && !("code-language" in g2.kinds),
    });
  }

  // --- CL14 (fix round 1, R1-LANG-08): the pt-BR twins (derived — toPtBr over the pt string) read Brazilian: the note's "mas não a
  // comece" (never the European "sem a começar" / the tu "comeces") and the garden why's "enquanto o tech.md não o registrar" -----
  {
    const why = (l) => String(((I.msg(l).garden || {}).why || {})["code-language"] || "(none before 1.43)");
    const br = NOTE("pt-BR");
    all("1.43 code language CL14: the pt-BR twins of codeLanguageNote and garden.why[\"code-language\"] read Brazilian — \"Proponha uma revisão dele, mas não a comece\", \"enquanto o tech.md não o registrar\" (got " + js([br.slice(br.indexOf("Já há código"), br.indexOf("Já há código") + 60), why("pt-BR").slice(0, 50)]) + ")", {
      note: br.includes("Já há código? Proponha uma revisão dele, mas não a comece (") && !/\bcomeces\b|sem a começar/.test(br),
      why: why("pt-BR").startsWith("enquanto o tech.md não o registrar, ") && !/até o tech\.md o registrar/.test(why("pt-BR")),
      ptStaysEuropean: NOTE("pt").includes("mas não a comeces (") && why("pt").startsWith("enquanto o tech.md não o registar, "),
    });
  }

  // --- CL15 (1.44 LANGX, LANG-09): the brief's glossary intro names the code's language for comments and new names ---------------
  // A PT glossary entry (*Fatura*) the task uses, in an EN / PT / ES / pt-BR project with no code language recorded: "use these
  // words exactly" alone gave the identifier `fatura` in English code. The intro now says that in comments and new names each term
  // takes the code's language — tech.md's `_Code language:_` (the English-stable marker, named in every language), else what the
  // code or a written rule uses (the precedence's second step, as codeLanguageNote proposes it — 1.44 fix round 1, R1-LANGX-05),
  // else English (the default chain: the brief has no Code language line while none is recorded). Scoped to comments and new
  // names, never "in code": that reaches text users see (a UI label), which follows the PRODUCT's language — the glossary's words
  // as defined only when the product speaks the glossary's language — and the intro says so too (R1-LANGX-01: a PT glossary in an
  // English product gave the label "Emitir fatura" while none is recorded, the brief's only word on it being "use exactly").
  // Mutations listed before the fixtures: ML7 / ML8 / ML9 the EN / PT / ES clause dropped, MX1a / MX1b PT / ES lose the last step,
  // MX1c / MX1d PT / ES scope back to "in code", MX4 EN's scope reverted to "in code"; L1a–c the product half dropped (EN / PT /
  // ES), L1d EN's product half naming the code's language, L5a–c the written-rule step back to "the code around it".
  {
    const WORDS = { en: ["in comments and new names", "else what the code or a written rule uses, else English);", "; in text users see, the product's language:"],
      pt: ["nos comentários e nos nomes novos", "senão o que o código ou uma regra escrita usa, senão inglês);", "; no texto que o utilizador vê, no idioma do produto:"],
      "pt-BR": ["nos comentários e nos nomes novos", "senão o que o código ou uma regra escrita usa, senão inglês);", "; no texto que o usuário vê, no idioma do produto:"],
      es: ["en los comentarios y los nombres nuevos", "si no, lo que usa el código o una regla escrita; si no, inglés);", "; en el texto que ve el usuario, en el idioma del producto:"] };
    const rows = LANGS.map((l) => {
      const p = proj("glossary-" + l);
      S.initProject(p, ["core"], l);
      write(p, path.join(".specs", "steering", "glossary.md"), "# Glossary\n\n- **Fatura** — documento fiscal emitido a um Cliente. _Avoid: conta, recibo_\n");
      const slug = S.createFeature(p, "Faturas", ["core"], "x", undefined, l).slug;
      write(p, path.join(".specs", slug, "requirements.md"), "# Requirements\n\n## US-1\n\n1. **US-1.AC-1** — QUANDO o cliente paga O SISTEMA DEVE enviar a fatura por email\n");
      write(p, path.join(".specs", slug, "tasks.md"), "# Tasks\n\n- [ ] 1. Enviar a fatura\n  - _Requirements: US-1.AC-1_\n  - _Verify: npm test_\n");
      const md = String(S.taskBrief(p, slug, 1).brief || "");
      const Q = I.msg(l).quality;
      const at = md.indexOf("\n" + Q.briefGlossaryHeading + "\n");
      const [intro, entry] = at >= 0 ? md.slice(at + Q.briefGlossaryHeading.length + 2).split("\n") : [null, null];
      return { l, intro, entry, message: Q.briefGlossaryIntro, codeLine: md.includes("**Code language:**") };
    });
    all("1.44 LANGX CL15 (LANG-09; fix round 1, R1-LANGX-01 / 05): the brief's glossary intro (EN / PT / ES / pt-BR, a PT glossary term the task uses, no code language recorded) says that in comments and new names each term takes the code's language — `_Code language:_`, else what the code or a written rule uses, else English —, that in text users see it takes the product's language, and ends with \":\" before the entries (got " + js(rows.map((r) => [r.l, r.intro])) + ")", {
      ...Object.fromEntries(rows.map((r) => [r.l + " intro", !!r.intro && r.intro === r.message && r.intro.includes("`_Code language:_`") && r.intro.endsWith(":") && /^- \*\*Fatura\*\* — /.test(r.entry || "") && !r.codeLine])),
      ...Object.fromEntries(rows.map((r) => [r.l + " scope and chain", !!r.intro && r.intro.includes(WORDS[r.l][0]) && r.intro.includes(WORDS[r.l][1])])),
      ...Object.fromEntries(rows.map((r) => [r.l + " product", !!r.intro && r.intro.endsWith(WORDS[r.l][2])])),
      enExact: (rows[0].intro || "") === "Use these words exactly as defined (.specs/steering/glossary.md) — never the avoided ones; in comments and new names, each takes the code's language (tech.md's `_Code language:_`, else what the code or a written rule uses, else English); in text users see, the product's language:",
      ptBrDerived: (rows.find((r) => r.l === "pt-BR").intro || "").startsWith("Use estas palavras ") && rows.find((r) => r.l === "pt-BR").intro === I.toPtBr(rows.find((r) => r.l === "pt").intro || ""),
    });
  }
};
