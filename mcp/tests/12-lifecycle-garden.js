"use strict";
// Lifecycle — the garden (1.43): spec_doctor {all: true} / `dev-spec doctor --all` (engine/garden.js) — ONE read-only report of the
// whole project by priority: tiers (trust · blocked · next · hygiene · advice), stable codes, each item's facts and command, each
// code's why once (`kinds`), doFirst, the 120-item cap that says what it hides (`more`); the doctor checks that read no feature input
// (`project: true`) run once over a project context; next_action's additive `task` / `signOff`. Every row was written from a mutation
// of the rule it names (the mutation list came first — the chain report): each fails without it. All fail on 1.42.0 (no `all`
// argument, no garden, no `project` field, no auditFeature) — except the doctor differential, a parity row that passes there by
// construction (said at it).

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

exports.run = async ({ ok, all, eq, rpc, payload, S, tmp, fsCalls, require, __dirname }) => {
  const js = JSON.stringify;
  const E = require(path.join(__dirname, "lib", "engine", "index.js"));
  const T = E.loadLazyTier(); // the garden's own names (the lazy tier: only its entries are in E)
  const I = require(path.join(__dirname, "lib", "i18n.js"));
  const G = (l) => I.msg(l || "en").garden;
  const call = async (name, args) => { const r = await rpc("tools/call", { name, arguments: args }); return { isError: !!(r.result && r.result.isError), p: payload(r) }; };
  const rd = (...a) => fs.readFileSync(path.join(...a), "utf8");
  const RUN = 'node -e "process.exit(0)"';
  const DS = I.DEV_SPEC;

  // --- the fixture: five features in five states (the design's probe, shaped like the real projects measured): checkout planned
  // (requirements approved, design filled), cart +tdd executing (2 / 4 ticked with evidence, depends on checkout), invoices finished
  // then drifted, search +tdd finished (no sign-off), notify just created; one lesson (cause, target) in cart AND search. Everything
  // through the engine's own gates — approvals without force, ticks with evidence, finishes with the check's run.
  let fillN = 0;
  const fillText = (text, slug, impl) => {
    let k = 0;
    text = text.replace(/_Implements: \[[^\]\n]*\]_/g, () => "_Implements: " + impl[(k++) % impl.length] + "_");
    for (let round = 0; round < 5; round++) {
      const ph = S.placeholderReport(text);
      if (!ph.length) break;
      const lines = text.split("\n");
      for (const p of ph) {
        const i = p.line - 1;
        if (p.kind === "todo") { lines[i] = "Decided for this feature: the concrete answer written here."; continue; }
        const at = lines[i].indexOf(p.text), t = p.text.replace(/^\[|\]$/g, "").trim();
        fillN++;
        const v = /^N$|^\d+(\.\d+)?$/.test(t) ? "200" : /path|\.\.\.|file|caminho|ruta/i.test(t) ? "src/" + slug + "/mod" + fillN + ".js" : /command|comando/i.test(t) ? RUN : "concrete item " + fillN;
        if (at >= 0) lines[i] = lines[i].slice(0, at) + v + lines[i].slice(at + p.text.length);
      }
      text = lines.join("\n");
    }
    return text.replace(/_Verify:[^\n]*_/g, "_Verify: " + RUN + "_");
  };
  const fill = (p, slug, files, impl) => {
    const dir = path.join(p, ".specs", slug);
    for (const f of files) if (fs.existsSync(path.join(dir, f))) fs.writeFileSync(path.join(dir, f), fillText(rd(dir, f), slug, impl));
  };
  const moreTasks = (p, slug, impl) => {
    const f = path.join(p, ".specs", slug, "tasks.md"), t = rd(f), ck = t.indexOf("**Checkpoint:**");
    let add = "";
    for (let i = 2; i <= 4; i++) add += "- [ ] " + i + ". [US1] step " + i + "\n  - _Requirements: US-1.AC-1_\n  - _Implements: " + impl[i % impl.length] + "_\n  - _Verify: " + RUN + "_\n";
    fs.writeFileSync(f, t.slice(0, ck) + add + t.slice(ck));
  };
  const writeCode = (p, slug, files) => { for (const f of files) { fs.mkdirSync(path.dirname(path.join(p, f)), { recursive: true }); fs.writeFileSync(path.join(p, f), "// " + slug + "\nmodule.exports = () => 1;\n"); } };
  const writeTests = (p, slug) => {
    const ids = [...new Set(rd(p, ".specs", slug, "test-plan.md").match(/T-\d+/g) || [])];
    for (const sub of ["tests/unit", "tests/e2e"]) { // two planned tests per criterion's T-ID: a unit and an e2e (the real two-layer plans)
      fs.mkdirSync(path.join(p, sub), { recursive: true });
      fs.writeFileSync(path.join(p, sub, slug + ".test.js"), ids.map((id) => `test("${id} behaves", () => {});`).join("\n") + "\n");
    }
  };
  const approveAll = (p, slug, upTo) => {
    for (let i = 0; i < 12; i++) {
      const next = (S.specDoctor(p, slug).pendingGates || [])[0];
      if (!next || next === upTo) return;
      const r = S.approvePhase(p, slug, next, "t");
      if (r.ok === false) throw new Error("fixture: " + slug + " " + next + " refused: " + js(r.failing || r.error));
    }
  };
  const tickAll = (p, slug, max) => {
    let n = 0;
    for (const b of S.taskBlocks(rd(p, ".specs", slug, "tasks.md"))) {
      if (b.done) continue;
      if (max != null && n >= max) break;
      const cmd = (S.taskMarkers(b).verify || [])[0] || RUN;
      const r = S.completeTask(p, slug, b.number, S.expectsFail(b) ? { command: cmd, exitCode: 1, summary: "AssertionError: expected 1, got 2" } : { command: cmd, exitCode: 0, summary: "ok" });
      if (r.ok === false) throw new Error("fixture: " + slug + " #" + b.number + ": " + r.error);
      n++;
    }
  };
  const finish = (p, slug) => {
    const r = S.finishFeature(p, slug, { write: true, evidence: [{ name: "test", command: RUN, exitCode: 0, summary: "ok" }] });
    if (!r.ok || r.ready === false) throw new Error("fixture: finish " + slug + " " + js(r.blockers || r.error));
  };
  const PLAN = ["requirements.md", "design.md", "test-plan.md", "quickstart.md", "checklist.md", "tasks.md"];
  const p1 = path.join(tmp, "proj-garden-p1");
  {
    fs.mkdirSync(p1, { recursive: true });
    S.initProject(p1, ["core"], "en", { checks: { test: RUN } });
    const mk = (name, tracks) => { const c = S.createFeature(p1, { name, tracks, summary: name + " summary", size: "s" }); if (!c.ok) throw new Error(js(c)); return c.slug; };
    const plan = (slug, impl) => { fill(p1, slug, PLAN, impl); moreTasks(p1, slug, impl); };
    const a = mk("Checkout", ["core"]);
    fill(p1, a, ["requirements.md"], ["src/checkout/pay.js"]); approveAll(p1, a, "design"); fill(p1, a, ["design.md"], ["src/checkout/pay.js"]);
    const b = mk("Cart", ["core", "tdd"]), bI = ["src/cart/cart.js", "src/cart/total.js"];
    plan(b, bI); writeCode(p1, b, bI); writeTests(p1, b); approveAll(p1, b); tickAll(p1, b, 2);
    const c = mk("Invoices", ["core"]), cI = ["src/invoices/invoice.js", "src/invoices/pdf.js"];
    plan(c, cI); writeCode(p1, c, cI); approveAll(p1, c); tickAll(p1, c); approveAll(p1, c); finish(p1, c);
    fs.appendFileSync(path.join(p1, cI[0]), "// edited after finish\n");
    const d = mk("Search", ["core", "tdd"]), dI = ["src/search/index.js", "src/search/rank.js"];
    plan(d, dI); writeCode(p1, d, dI); writeTests(p1, d); approveAll(p1, d); tickAll(p1, d); approveAll(p1, d); finish(p1, d);
    mk("Notify", ["core"]);
    S.decide(p1, b, { kind: "lesson", cause: "guidance-missing", target: "src/cart/cart.js", title: "Money rounding", decision: "Rounding was not in tech.md." });
    S.decide(p1, d, { kind: "lesson", cause: "guidance-missing", target: "src/cart/cart.js", title: "Money rounding again", decision: "The same miss." });
    S.setDependency(p1, b, [a]);
  }
  let copies = 0;
  const copy = () => { const d = path.join(tmp, "proj-garden-c" + (++copies)); fs.cpSync(p1, d, { recursive: true }); return d; };
  const sig = (it) => [it.tier, it.code, it.feature || it.check || "", it.step || ""].join(" ").trim();
  const seen = []; // every garden computed below with its project: the command differential reads their next items
  const garden = (p, opts) => { const g = S.garden(p, opts); if (g.ok) seen.push([p, g]); return g; };
  const tree = (p) => { // .specs/ and the code, byte for byte (the garden writes nothing)
    const h = crypto.createHash("sha1");
    const walk = (d) => { for (const n of fs.readdirSync(d).sort()) { const f = path.join(d, n); if (fs.statSync(f).isDirectory()) walk(f); else h.update(f + "\0" + fs.readFileSync(f)); } };
    walk(p);
    return h.digest("hex");
  };

  // --- the order (case 3 of the design: a drift, an executing feature ahead of its dependency, the ordinary steps, hygiene, advice) -
  {
    const before = tree(p1);
    const g = garden(p1);
    const items = g.items;
    const codes = [...new Set(items.map((it) => it.code))];
    const by = (code, f) => items.find((it) => it.code === code && it.feature === f) || {};
    all("1.43 garden: the probe project's items in their order — tier → code → the feature's status (executing · finished · planning · not-started) → slug: the finished-then-drifted invoices first (trust), cart's open dependency (blocked), the next steps in flight first, each feature's doctor, the steering check ONCE, then the advice; tiers count every item, doFirst the first five outside advice, kinds the codes present (each code's why once); nothing written (got " +
      js(items.map(sig)) + ")", {
      order: () => js(items.map(sig)) === js(["trust next invoices drift", "blocked dependency-open cart", "next next cart implement", "next next search finished",
        "next next checkout fill", "next next notify fill", "hygiene doctor cart", "hygiene doctor invoices", "hygiene doctor search", "hygiene doctor checkout",
        "hygiene doctor notify", "hygiene project-check steering", "advice prune", "advice steering-file", "advice code-language", "advice lesson-repeated"]),
      head: () => g.ok === true && g.lang === "en" && g.features === 5 && g.archived === 0 && js(g.guardian) === js({ installed: false, gate: false }) && js(g.more) === js({ items: 0 }),
      tiers: () => js(g.tiers) === js({ trust: 1, blocked: 1, next: 4, hygiene: 6, advice: 4 }),
      doFirst: () => js(g.doFirst) === js([0, 1, 2, 3, 4]) && g.doFirst.every((i) => items[i].tier !== "advice"),
      kinds: () => js(Object.keys(g.kinds)) === js(codes) && codes.every((c) => js(g.kinds[c]) === js({ why: G().why[c] })),
      drift: () => js(by("next", "invoices")) === js({ tier: "trust", code: "next", feature: "invoices", step: "drift", changed: 1, command: "/spec-review invoices converge" }),
      implement: () => by("next", "cart").task === 3 && by("next", "cart").command === "/executeTask cart",
      signOff: () => by("next", "search").signOff === "missing" && by("next", "search").command === "/approve search execution",
      dependency: () => js(by("dependency-open", "cart").deps) === js(["checkout"]),
      steeringOnce: () => items.filter((it) => it.code === "project-check" && it.check === "steering").length === 1 && items.every((it) => it.code !== "doctor" || !it.warn.includes("steering")),
      advice: () => js(by("prune").features || items.find((it) => it.code === "prune").features) === js(["search"]) &&
        js(items.find((it) => it.code === "steering-file")) === js({ tier: "advice", code: "steering-file", track: "tdd", file: "testing-standards.md", features: ["cart", "search"], command: DS + " steering testing-standards.md" }) &&
        js(items.find((it) => it.code === "lesson-repeated").features) === js(["cart", "search"]) && !items.some((it) => it.code === "test-value"),
      readOnly: () => tree(p1) === before,
    });
    const lines = S.gardenLines(g);
    all("1.43 garden: the CLI's report (gardenLines) — the head with the tier counts, Do first, one list per tier, each item numbered with its feature, what and command, each code's why once, and the closing line (a report, never a gate)", {
      head: () => lines[0] === G().head(5, 0, "trust 1 · blocked 1 · next 4 · hygiene 6 · advice 4"),
      doFirst: () => lines[2] === G().doFirst && lines[3] === "  #1 invoices — " + I.msg("en").upgrade.item.drift(1, "invoices"),
      tiers: () => ["trust", "blocked", "next", "hygiene", "advice"].every((t) => lines.includes(G().tier[t])),
      item: () => lines.includes("  #3 cart — task 3 → /executeTask cart") && lines.includes("  #6 notify — fill requirements.md → /spec notify requirements"),
      whyOnce: () => lines.filter((l) => l === "      " + G().whyLine(G().why.doctor)).length === 1,
      closing: () => lines[lines.length - 1] === G().report && !lines.includes(G().guardian),
    });
  }

  // --- the edge projects: a fresh one, one feature to approve, a 1.40 project with bare AC IDs ---------------------------------------
  {
    const p0 = path.join(tmp, "proj-garden-init");
    fs.mkdirSync(p0);
    S.initProject(p0, ["core"], "en");
    const g0 = garden(p0);
    const p2 = path.join(tmp, "proj-garden-one");
    fs.mkdirSync(p2);
    S.initProject(p2, ["core"], "en");
    const one = S.createFeature(p2, { name: "Login", tracks: ["core"], summary: "sign in" });
    fill(p2, one.slug, ["classification.md", "requirements.md"], ["src/login.js"]);
    S.approvePhase(p2, one.slug, "classification", "t");
    const g2 = garden(p2);
    const p13 = path.join(tmp, "proj-garden-legacy");
    fs.mkdirSync(p13);
    S.initProject(p13, ["core"], "en");
    const old = S.createFeature(p13, { name: "Legacy", tracks: ["core"], summary: "an old one" });
    fill(p13, old.slug, ["classification.md", "requirements.md"], ["src/legacy.js"]);
    S.approvePhase(p13, old.slug, "classification", "t");
    const rq = path.join(p13, ".specs", old.slug, "requirements.md");
    fs.writeFileSync(rq, rd(rq).replace(/US-\d+\.AC-/g, "AC-")); // bare AC-n IDs, as before 1.22
    const rmF = path.join(p13, ".specs", "roadmap.json"), rm = JSON.parse(rd(rmF));
    rm.meta.specVersion = "1.40.0";
    fs.writeFileSync(rmF, js(rm));
    const g13 = garden(p13);
    const pFf = copy(); // checkout (size s): its tasks filled too — the design approval's step names the fast-forward through tasks
    fill(pFf, "checkout", ["tasks.md"], ["src/checkout/pay.js"]);
    const gff = garden(pFf), ff = gff.items.find((it) => it.code === "next" && it.feature === "checkout") || {};
    const up = g13.items.filter((it) => it.code === "upgrade"), n13 = g13.items.find((it) => it.code === "next") || {};
    all("1.43 garden: a project with no feature reports its own items — the steering check, first and in doFirst (the project checks run with no feature at all); one feature to approve → its approve item and command; a 1.40-stamped project with bare AC-n IDs → its next step blocked (the requirements gate refuses) and exactly ONE upgrade item naming the feature and the stamp (got " +
      js([g0.items.map(sig), g2.items.map(sig), g13.items.map(sig), up]) + ")", {
      initOnly: () => g0.features === 0 && js(g0.items.map(sig)) === js(["hygiene project-check steering"]) && js(g0.doFirst) === js([0]) && S.gardenLines(g0).includes(G().noFeatures),
      approve: () => js(g2.items.find((it) => it.code === "next")) === js({ tier: "next", code: "next", feature: "login", step: "approve", phase: "requirements", command: "/approve login requirements" }),
      blocked: () => n13.tier === "blocked" && n13.step === "fix" && n13.phase === "requirements" && n13.command === "/spec-doctor legacy" && n13.failing.length > 0,
      upgrade: () => up.length === 1 && js(up[0]) === js({ tier: "hygiene", code: "upgrade", features: ["legacy"], stamp: { from: "1.40.0", to: S.engineVersion() }, command: "/spec-upgrade" }),
      noneWhenCurrent: () => !g2.items.some((it) => it.code === "upgrade") && !g0.items.some((it) => it.code === "upgrade"),
      fastForward: () => ff.step === "approve" && ff.phase === "design" && ff.command === "/approve checkout --through tasks",
    });
  }

  // --- trust facts the step does not name, and the step that names them (no item twice) ----------------------------------------------
  {
    const pTick = copy(); // task 3 ticked by hand mid-execution: next_action says implement #4
    const tf = path.join(pTick, ".specs", "cart", "tasks.md");
    fs.writeFileSync(tf, rd(tf).replace("- [ ] 3.", "- [x] 3."));
    const gt = garden(pTick), ct = gt.items.filter((it) => it.feature === "cart");
    const pAll = copy(); // every task ticked, 3 and 4 by hand: the step itself is verify
    const af = path.join(pAll, ".specs", "cart", "tasks.md");
    fs.writeFileSync(af, rd(af).replace("- [ ] 3.", "- [x] 3.").replace("- [ ] 4.", "- [x] 4."));
    const ga = garden(pAll), ca = ga.items.filter((it) => it.feature === "cart");
    const pEdit = copy(); // an approved requirements.md edited since: the step is re-review
    fs.appendFileSync(path.join(pEdit, ".specs", "cart", "requirements.md"), "\nA note added after the approval.\n");
    const ge = garden(pEdit), ce = ge.items.filter((it) => it.feature === "cart");
    all("1.43 garden: a tick without its run is a trust item above the step that ignores it (cart ticked #3 by hand, next_action says implement #4); when the step itself is verify it names the task and is trust — no unverified item beside it; an approved artifact edited since → the re-review step, trust, its spec_impact line — no `changed` item beside it (got " +
      js([ct.map(sig), ca.map(sig), ce.map(sig)]) + ")", {
      unverified: () => js(ct[0]) === js({ tier: "trust", code: "unverified", feature: "cart", tasks: [{ number: 3, reason: "no-evidence" }], command: DS + " done cart 3 --run" }),
      above: () => ct.findIndex((it) => it.code === "unverified") < ct.findIndex((it) => it.code === "next") && ct.find((it) => it.code === "next").task === 4,
      verifyStep: () => js(ca.find((it) => it.code === "next")) === js({ tier: "trust", code: "next", feature: "cart", step: "verify", task: 3, command: DS + " done cart 3 --run" }) &&
        !ca.some((it) => it.code === "unverified"),
      reReview: () => js(ce.find((it) => it.code === "next")) === js({ tier: "trust", code: "next", feature: "cart", step: "re-review", files: ["requirements.md"], command: DS + " impact cart --phase requirements" }) &&
        !ce.some((it) => it.code === "changed"),
    });
  }

  // --- a broken roadmap.json, a broken .state.json, a cycle ---------------------------------------------------------------------------
  {
    const pRm = copy();
    const rmF = path.join(pRm, ".specs", "roadmap.json");
    fs.writeFileSync(rmF, "<<<<<<< HEAD\n" + rd(rmF) + "=======\n{}\n>>>>>>> other\n");
    const gr = garden(pRm);
    const pSt = copy();
    const sf = path.join(pSt, ".specs", "checkout", ".state.json");
    fs.writeFileSync(sf, rd(sf).slice(0, 40));
    const gs = garden(pSt);
    const pCy = copy();
    const cyF = path.join(pCy, ".specs", "roadmap.json"), cy = JSON.parse(rd(cyF));
    cy.features.checkout = { dependsOn: ["cart"] };
    fs.writeFileSync(cyF, js(cy));
    const gc = garden(pCy);
    const roadmapItems = gr.items.filter((it) => it.code === "roadmap");
    all("1.43 garden: roadmap.json with merge-conflict markers → ONE trust item naming every feature (each one's step is to repair it — folded, never a fix item each), no roadmap reading, no stamp read as behind; the drift fact still has its own item; a truncated .state.json → that feature's state item, the others ranked as ever; a dependency cycle → one roadmap-cycle item (got " +
      js([gr.items.map(sig), gs.items.slice(0, 4).map(sig), gc.items.filter((it) => it.tier === "blocked")]) + ")", {
      oneRoadmap: () => roadmapItems.length === 1 && roadmapItems[0].tier === "trust" && gr.items[0] === roadmapItems[0] &&
        js(roadmapItems[0].features) === js(["cart", "checkout", "invoices", "notify", "search"]) && roadmapItems[0].file === ".specs/roadmap.json" && /roadmap\.json/.test(roadmapItems[0].detail),
      noFix: () => !gr.items.some((it) => it.code === "next") && !gr.items.some((it) => it.code === "dependency-open" || it.code === "roadmap-cycle" || it.code === "upgrade"),
      driftKept: () => gr.items.some((it) => it.code === "drift" && it.feature === "invoices" && it.tier === "trust"),
      state: () => gs.items[0].code === "state" && gs.items[0].feature === "checkout" && gs.items[0].tier === "trust" && /\.state\.json/.test(gs.items[0].detail) &&
        !gs.items.some((it) => it.code === "next" && it.feature === "checkout") && gs.items.some((it) => sig(it) === "next next cart implement"),
      cycle: () => js(gc.items.filter((it) => it.code === "roadmap-cycle")) === js([{ tier: "blocked", code: "roadmap-cycle", cycle: ["cart", "checkout", "cart"], command: "/roadmap" }]),
      notStarted: () => js(gc.items.filter((it) => it.code === "dependency-open").map((it) => it.feature)) === js(["cart"]), // checkout waits on cart too, but nothing of it started
    });
  }

  // --- the finished features: the checks to run again, a finish baseline gone stale, an archived feature ------------------------------
  {
    const pSuite = copy(); // search's task 1 re-run after its finish: the project check has no passing run since → verify with suite
    S.completeTask(pSuite, "search", 1, { command: RUN, exitCode: 0, summary: "ok" });
    const gu = garden(pSuite), su = gu.items.find((it) => it.code === "next" && it.feature === "search") || {};
    const pStale = copy(); // search's requirements edited and approved again after its finish: finish it again
    fs.appendFileSync(path.join(pStale, ".specs", "search", "requirements.md"), "\nOne more line after the finish.\n");
    S.approvePhase(pStale, "search", "requirements", "t");
    const gst = garden(pStale), st = gst.items.find((it) => it.code === "next" && it.feature === "search") || {};
    const pArch = copy();
    S.archiveFeature(pArch, "search");
    const gar = garden(pArch);
    const pSigned = copy(); // search signed off: finished, nothing left — no next item
    S.approvePhase(pSigned, "search", "execution", "t");
    const gsg = garden(pSigned);
    all("1.43 garden: a finished feature whose project checks need a run again → verify with its suite, ordinary work (next) and its finish --run line; its finish baseline stale → finish again, trust; an archived feature is counted, never audited — its lesson still repeats (spec_metrics' walk reads archived folders) (got " +
      js([su, st, gar.archived, gar.items.filter((it) => it.code === "lesson-repeated")]) + ")", {
      suite: () => js(su) === js({ tier: "next", code: "next", feature: "search", step: "verify", suite: ["test"], command: DS + " finish search --run" }),
      stale: () => js(st) === js({ tier: "trust", code: "next", feature: "search", step: "finish", again: true, command: "/spec-finish search" }) &&
        !gst.items.some((it) => it.code === "stale"),
      signedOff: () => !gsg.items.some((it) => it.code === "next" && it.feature === "search") && S.nextAction(pSigned, "search").step === "finished",
      archived: () => gar.archived === 1 && gar.features === 4 && !gar.items.some((it) => it.feature === "search" || (it.features || []).includes("search")),
      lesson: () => js(gar.items.filter((it) => it.code === "lesson-repeated").map((it) => it.features)) === js([["cart", "_archive/search"]]),
    });
  }

  // --- the cap: what it hides, and that it says so --------------------------------------------------------------------------------
  {
    // (max 9 — 8 before INT's code-language item joined the advice: the same seven cut, 16 items in all)
    const g8 = garden(p1, { max: 9 }), g0 = garden(p1, { max: 0 });
    const tail = S.gardenLines(g8);
    all("1.43 garden: the cap cuts only what a feature's own command names again — the doctor items first, then the next-tier next items from the bottom (not-started first) — never a trust or blocked item, never a project item; `more` counts them by code and names their features, the tiers still count every item, and the report says both commands (got " +
      js([g8.items.map(sig), g8.more, g0.items.map(sig), g0.more]) + ")", {
      eight: () => js(g8.items.map(sig)) === js(["trust next invoices drift", "blocked dependency-open cart", "next next cart implement", "next next search finished",
        "hygiene project-check steering", "advice prune", "advice steering-file", "advice code-language", "advice lesson-repeated"]),
      more: () => js(g8.more) === js({ items: 7, byCode: { doctor: 5, next: 2 }, features: ["cart", "checkout", "invoices", "notify", "search"] }),
      tiers: () => js(g8.tiers) === js({ trust: 1, blocked: 1, next: 4, hygiene: 6, advice: 4 }) && js(g8.doFirst) === js([0, 1, 2, 3, 4]),
      zero: () => js(g0.items.map(sig)) === js(["trust next invoices drift", "blocked dependency-open cart", "hygiene project-check steering", "advice prune", "advice steering-file", "advice code-language", "advice lesson-repeated"]) &&
        g0.more.items === 9 && js(g0.more.byCode) === js({ doctor: 5, next: 4 }),
      said: () => tail.includes(G().more(7, "cart, checkout, invoices, notify, search")) && /doctor <feature>/.test(G().more(1, "x")) && /next-action <feature>/.test(G().more(1, "x")),
      bound: () => T.GARDEN_ITEMS_MAX === 120,
    });
  }

  // --- one walk of the test code: the doctors share the garden's scan (a COUNT — the opens under tests/; a second walk's listing is
  // served from the read cache, its opens are not) -------------------------------------------------------------------------------
  {
    const under = path.join(p1, "tests") + path.sep;
    const scan = fsCalls(under, () => S.scanTestCode(p1)).openSync || 0;
    const own = fsCalls(under, () => S.withReadCache(() => { S.specDoctor(p1, "cart"); S.specDoctor(p1, "search"); })).openSync || 0;
    const g = fsCalls(under, () => S.garden(p1)).openSync || 0;
    all("1.43 garden: ONE walk of the test code for the whole report — the garden opens under tests/ what one scanTestCode opens (" + scan + "), while two doctors with their own walks open twice that (" + own + "): the doctors share its scan (got " + g + ")", {
      walks: () => scan > 0 && own === 2 * scan,
      shared: () => g === scan,
    });
  }

  // --- the project-scoped checks: a property, both ways — every `project: true` entry reads only the project context; every other entry
  // with a run reads feature input (an entry added without the field would repeat per feature) -----------------------------------------
  {
    const KEYS = new Set(["projectDir", "root", "lang", "fm", "m", "lean", "checks"]);
    const fm = I.msg("en");
    const ctx = () => new Proxy({ projectDir: p1, root: path.join(p1, ".specs"), lang: "en", fm, m: fm.doctor, lean: false, checks: [] },
      { get: (o, k) => { if (typeof k === "symbol" || KEYS.has(k)) return o[k]; throw new Error("feature input: " + String(k)); } });
    const reads = (e) => { try { const c = ctx(); if (e.applies) e.applies(c); e.run(c); return null; } catch (x) { return x.message; } };
    const project = E.DOCTOR_CHECKS.filter((e) => e.project), others = E.DOCTOR_CHECKS.filter((e) => !e.project && e.run);
    const leaks = project.map((e) => [e.id, reads(e)]).filter(([, r]) => r);
    const quiet = others.map((e) => [e.id, reads(e)]).filter(([, r]) => !r || !/^feature input: /.test(r));
    all("1.43 garden: `project: true` is a property of the inputs — every such doctor entry (" + project.map((e) => e.id).join(", ") + ") runs over the project context alone, and every other entry with a run reads feature input (got leaks " +
      js(leaks) + ", quiet " + js(quiet) + ")", {
      some: () => project.length >= 5,
      projectOnly: () => !leaks.length,
      othersRead: () => others.length > 30 && !quiet.length,
    });
    // the doctor never reads the field: specDoctor, next_action (the lean doctor) and an approval's dry run answer the same with it
    // deleted from every entry (a PARITY row — it passes on 1.42.0 by construction; the mutation it catches: the doctor or a gate
    // skipping `project` entries, "already in the garden")
    const answers = () => ["checkout", "cart", "invoices", "search", "notify"].map((f) => {
      const d = S.specDoctor(p1, f);
      return js([d, S.nextAction(p1, f), S.approvePhase(p1, f, (d.pendingGates || [])[0] || "execution", "t", { dryRun: true })]);
    });
    const withField = answers();
    const saved = E.DOCTOR_CHECKS.filter((e) => e.project);
    saved.forEach((e) => { delete e.project; });
    let without;
    try { without = answers(); } finally { saved.forEach((e) => { e.project = true; }); }
    const src = rd(__dirname, "lib", "engine", "doctor.js").replace(/\/\/[^\n]*/g, "");
    const reportFn = (src.match(/function projectChecksReport\([\s\S]*?\n\}/) || [""])[0];
    all("1.43 garden: the doctor, next_action and an approval's dry run answer the same with `project` deleted from every entry (a parity row: it holds on 1.42.0 by construction); doctor.js reads the field only in projectChecksReport", {
      same: () => withField.every((a, i) => a === without[i]),
      oneReader: () => (src.match(/\w+\.project\b(?![\w-])/g) || []).length === 1 && /\be\.project\b/.test(reportFn),
    });
  }

  // --- next_action's steps → tiers: every literal step the engine emits has its entry; an unknown one reads as blocked ----------------
  {
    const engDir = path.join(__dirname, "lib", "engine");
    const steps = new Set();
    for (const f of fs.readdirSync(engDir).filter((x) => x.endsWith(".js"))) for (const m of rd(engDir, f).matchAll(/\bstep(?: =|:) "([a-z-]+)"/g)) steps.add(m[1]);
    const table = Object.keys(T.GARDEN_STEP_TIER);
    all("1.43 garden: GARDEN_STEP_TIER holds every literal step code the engine assigns (" + steps.size + ": " + [...steps].sort().join(", ") + ") and nothing else; a step it doesn't know reads as blocked — loud, never a quiet next", {
      covered: () => steps.size >= 17 && [...steps].every((s) => table.includes(s)),
      noDead: () => table.every((s) => steps.has(s)),
      unknown: () => T.gardenStepTier("not-a-step", {}, {}) === "blocked" && T.gardenStepTier("implement", {}, {}) === "next",
      codes: () => T.GARDEN_CODES.length === 19 /* 1.43 INT: + code-language */ && js(T.GARDEN_TIERS) === js(["trust", "blocked", "next", "hygiene", "advice"]),
    });
  }

  // --- the audit split: spec_upgrade's entries are auditFeature's audits, and the next_action result it hands on is next_action's own --
  {
    const active = E.featureDirs(p1).filter((s) => !s.archived);
    const got = S.withReadCache(() => { let sc; const ctx = { scan: () => sc || (sc = E.scanTestCode(p1)) }; return active.map((s) => E.auditFeature(p1, s, ctx)); });
    const up = S.specUpgrade(p1);
    all("1.43 garden: auditFeature → {audit, next} — the audits are spec_upgrade's features entry for entry, and each next is that feature's spec_next_action result", {
      audits: () => js(up.features) === js(got.map((x) => x.audit)),
      next: () => got.every((x, i) => js(x.next) === js(S.nextAction(p1, active[i].slug))),
    });
  }

  // --- the advice: a track's steering file (a track pack's too), the Test Value rule in steering --------------------------------------
  {
    const pp = path.join(tmp, "proj-garden-pack");
    fs.mkdirSync(path.join(pp, ".specs", "tracks", "acme"), { recursive: true });
    S.initProject(pp, ["core"], "en");
    fs.writeFileSync(path.join(pp, ".specs", "tracks", "acme", "track.json"), js({ name: "acme", marker: "ACME", title: { en: "Acme" }, sections: [{ name: "Scope" }], steering: "acme-rules.md" }));
    S.createFeature(pp, { name: "Widget", tracks: ["core", "acme"], summary: "a widget" });
    fs.unlinkSync(path.join(pp, ".specs", "steering", "acme-rules.md")); // spec_create wrote the pack's file; a later loss is the case
    const gp = garden(pp);
    const ppt = path.join(tmp, "proj-garden-pt");
    fs.mkdirSync(ppt);
    S.initProject(ppt, ["core", "tdd"], "pt");
    S.createFeature(ppt, { name: "Pagamentos", tracks: ["core", "tdd"], summary: "pagar" });
    const ts = path.join(ppt, ".specs", "steering", "testing-standards.md");
    const gTpl = garden(ppt);
    fs.writeFileSync(ts, rd(ts).split("\n").filter((l) => !/\/spec-review/.test(l)).join("\n")); // the heading stays: "## Valor dos Testes"
    const gHead = garden(ppt);
    const pOld = copy(); // a pre-1.41 testing-standards.md: no Test Value section at all (all four real +tdd projects measured)
    fs.writeFileSync(path.join(pOld, ".specs", "steering", "testing-standards.md"), "# Testing Standards\n\n## Runner & Tooling\n- Unit: node --test\n\n## TDD Discipline\n- No implementation before a failing test.\n");
    const gOld = garden(pOld);
    const pDir = copy(); // a FOLDER named testing-standards.md: no steering file — the steering-file item, never test-value
    fs.mkdirSync(path.join(pDir, ".specs", "steering", "testing-standards.md"));
    const gDir = garden(pDir);
    const tv = (g) => g.items.filter((it) => it.code === "test-value");
    all("1.43 garden: a track's steering file missing → one advice item per track and file, a track pack's own included (its accessor); testing-standards.md naming no pruning pass (/spec-review … prune) → test-value — ONE predicate, never the heading: a PT file keeping \"## Valor dos Testes\" without the line has it, every template copy has not, a missing file is steering-file only (got " +
      js([gp.items.filter((it) => it.code === "steering-file"), tv(gTpl), tv(gHead), tv(gOld)]) + ")", {
      pack: () => js(gp.items.filter((it) => it.code === "steering-file")) === js([{ tier: "advice", code: "steering-file", track: "acme", file: "acme-rules.md", features: ["widget"], command: DS + " steering acme-rules.md" }]),
      template: () => !tv(gTpl).length && /## Valor dos Testes/.test(rd(ts)),
      heading: () => js(tv(gHead)) === js([{ tier: "advice", code: "test-value", features: ["pagamentos"], file: ".specs/steering/testing-standards.md" }]),
      preTestValue: () => js(tv(gOld).map((it) => it.features)) === js([["cart", "search"]]) && !gOld.items.some((it) => it.code === "steering-file"),
      neverBoth: () => !tv(garden(p1)).length,
      unreadable: () => !tv(gDir).length && js(gDir.items.filter((it) => it.code === "steering-file").map((it) => [it.track, it.file, it.features])) === js([["tdd", "testing-standards.md", ["cart", "search"]]]),
      doFirst: () => [gp, gHead].every((g) => g.items.filter((it) => it.tier !== "advice").length < 5 && js(g.doFirst) === js(g.items.map((it, i) => [it, i]).filter(([it]) => it.tier !== "advice").map(([, i]) => i))),
    });
  }

  // --- the code language (1.43 INT): no `_Code language:_` recorded in tech.md (codeLanguageOf — "not recorded" as doctor reads the
  // line: the stub's slot is no answer) while an active feature exists → ONE advice item, /spec-adopt code-language; never in doFirst ----
  {
    const TECH = (p) => path.join(p, ".specs", "steering", "tech.md");
    const one = (tag, tech) => { // a fresh EN project with one feature; tech: the stub as init wrote it (null) or a text of its own
      const p = path.join(tmp, "proj-garden-cl-" + tag);
      fs.mkdirSync(p);
      S.initProject(p, ["core"], "en");
      S.createFeature(p, { name: "Login", tracks: ["core"], summary: "sign in" });
      if (tech != null) fs.writeFileSync(TECH(p), typeof tech === "function" ? tech(rd(TECH(p))) : tech);
      return p;
    };
    const cl = (g) => g.items.filter((it) => it.code === "code-language");
    const pNone = path.join(tmp, "proj-garden-cl-none");
    fs.mkdirSync(pNone);
    S.initProject(pNone, ["core"], "en");
    const gNone = garden(pNone);
    const pStub = one("stub", null), gStub = garden(pStub);
    const gNoMarker = garden(one("nomarker", "# Tech\n\n## Stack\n- Node 20, no framework\n"));
    const gEg = garden(one("eg", "# Tech\n\n## Conventions\n- Code comments and identifiers: _Code language: [e.g. English]_\n"));
    const gRec = garden(one("recorded", (t) => t.replace(/_Code language: \[[^\]]*\]_/, "_Code language: English_")));
    const pArch = one("archived", null);
    S.archiveFeature(pArch, "login");
    const gArch = garden(pArch);
    const ITEM = { tier: "advice", code: "code-language", file: ".specs/steering/tech.md", command: "/spec-adopt code-language" };
    const at = gStub.items.findIndex((it) => it.code === "code-language");
    const lines = S.gardenLines(gStub);
    all("1.43 garden: no code language recorded and an active feature → ONE advice item (tech.md, /spec-adopt code-language) — tech.md without the marker, the stub's own slot line and `[e.g. English]` alike (not recorded, as doctor reads the line); recorded → none; no feature, or only an archived one → none; never in doFirst; its why once and its CLI line (got " +
      js({ none: cl(gNone), stub: cl(gStub), noMarker: cl(gNoMarker).length, eg: cl(gEg).length, rec: cl(gRec), arch: [gArch.features, gArch.archived, cl(gArch)], doFirst: gStub.doFirst, at }) + ")", {
      noFeature: gNone.features === 0 && !cl(gNone).length,
      stub: js(cl(gStub)) === js([ITEM]) && E.codeLanguageOf(pStub) === null && /_Code language: \[[^\]]+\]_/.test(rd(TECH(pStub))),
      noMarker: js(cl(gNoMarker)) === js([ITEM]),
      eg: js(cl(gEg)) === js([ITEM]),
      recorded: gRec.features === 1 && !cl(gRec).length,
      archivedOnly: gArch.features === 0 && gArch.archived === 1 && !cl(gArch).length,
      neverDoFirst: at >= 0 && gStub.items.filter((it) => it.tier !== "advice").length < 5 && !gStub.doFirst.includes(at),
      why: js(gStub.kinds["code-language"]) === js({ why: G().why["code-language"] }) && typeof G().why["code-language"] === "string",
      line: lines.includes("  #" + (at + 1) + " " + G().what.codeLanguage + " → /spec-adopt code-language") &&
        lines.filter((l) => l === "      " + G().whyLine(G().why["code-language"])).length === 1,
    });
  }

  // --- the languages: the report in the PROJECT's language (an ES feature in a PT project), its codes and commands language-free -----
  {
    const pl = path.join(tmp, "proj-garden-lang");
    fs.mkdirSync(pl);
    S.initProject(pl, ["core"], "pt");
    S.createFeature(pl, { name: "Pagamentos", tracks: ["core"], summary: "pagar" });
    S.createFeature(pl, { name: "Pagos", tracks: ["core"], summary: "pagar", lang: "es" });
    const g = garden(pl);
    const steer = g.items.find((it) => it.code === "project-check" && it.check === "steering") || {};
    const lines = S.gardenLines(g);
    all("1.43 garden: a PT project with an ES feature — the result's lang and every why in Portuguese (the project's, never a feature's), the project checks' details in Portuguese too, the step labels of both features in the report's Portuguese; codes and commands stay as they are (got " +
      js([g.lang, Object.keys(g.kinds), steer.detail, lines.slice(0, 4)]) + ")", {
      lang: () => g.lang === "pt" && Object.entries(g.kinds).every(([c, k]) => k.why === G("pt").why[c]),
      detail: () => steer.detail === E.projectChecksReport(pl, "pt").find((x) => x.id === "steering").detail && steer.detail !== E.projectChecksReport(pl, "en").find((x) => x.id === "steering").detail,
      lines: () => lines[0].startsWith("Jardim — 2 ") && lines.some((l) => /#\d+ pagos — preencher classification\.md → \/spec pagos$/.test(l)),
      commands: () => g.items.filter((it) => it.code === "next").every((it) => it.command === "/spec " + it.feature),
    });
  }

  // --- dev-guardian: offered when the project has .guardian/ (advice, never in doFirst); installed → said in the report ----------------
  {
    const pg = copy();
    fs.mkdirSync(path.join(pg, ".guardian"));
    const g1 = garden(pg);
    const cliDir = path.join(tmp, "garden-dg");
    fs.mkdirSync(cliDir);
    fs.writeFileSync(path.join(cliDir, "dev-guardian.mjs"), "// a stand-in: only its path is read\n");
    const saved = process.env.DEV_GUARDIAN_CLI;
    process.env.DEV_GUARDIAN_CLI = path.join(cliDir, "dev-guardian.mjs");
    let g2;
    try { g2 = garden(pg); } finally { if (saved === undefined) delete process.env.DEV_GUARDIAN_CLI; else process.env.DEV_GUARDIAN_CLI = saved; }
    const offer = g1.items.find((it) => it.code === "guardian-offer") || {};
    all("1.43 garden: dev-guardian — a project with .guardian/ and no gate gets the offer (advice, its own text and init line, never in doFirst); `guardian` says whether it is installed (the command runs its checkup from it) and the report says so", {
      offer: () => offer.tier === "advice" && offer.text === I.msg("en").guardian.offer(false, true) && offer.command === DS + " init --guardian" && !g1.doFirst.some((i) => g1.items[i] === offer),
      flags: () => js(g1.guardian) === js({ installed: false, gate: false }) && js(g2.guardian) === js({ installed: true, gate: false }),
      said: () => S.gardenLines(g2).includes(G().guardian) && !S.gardenLines(g1).includes(G().guardian),
    });
  }

  // --- the command differential: a next item's command is the one next_action's recommendation names (two on purpose: fill → the
  // command that writes the artifact, the recommendation naming what to run after it; a fix with a refused gate → /spec-doctor, the
  // recommendation naming the approval after the fix — an approval is never the command of a blocked item). Spikes: /spec-spike. -------
  {
    const bad = [], steps = new Set();
    for (const [p, g] of seen) {
      for (const it of g.items.filter((x) => x.code === "next")) {
        const rec = S.nextAction(p, it.feature).recommendation;
        steps.add(it.step + (it.suite ? "+suite" : ""));
        const phase = it.file ? Object.keys(E.PHASE_FILE).find((ph) => E.PHASE_FILE[ph] === it.file) : null;
        const good = it.step === "fill" ? it.command === "/spec " + it.feature + (phase && phase !== "classification" ? " " + phase : "") && rec.includes(it.file)
          : it.step === "fix" && it.phase ? it.command === "/spec-doctor " + it.feature && rec.includes("/approve " + it.feature + " " + it.phase)
            : rec.includes(it.command);
        if (!good) bad.push([path.basename(p), it.feature, it.step, it.command, rec.slice(0, 160)]);
      }
    }
    all("1.43 garden: every next item's command is next_action's own for that feature — over every garden of this file (" + seen.length + "), every step they reach (" + [...steps].sort().join(", ") + ") (got " + js(bad.slice(0, 4)) + ")", {
      reached: () => ["drift", "implement", "finished", "fill", "approve", "verify", "verify+suite", "finish", "re-review", "fix"].every((s) => steps.has(s)),
      agree: () => !bad.length,
    });
  }

  // --- the MCP surface: a mode of spec_doctor, its refusals unchanged ------------------------------------------------------------------
  {
    const noName = await call("spec_doctor", {});
    const both = await call("spec_doctor", { all: true, name: "cart", projectDir: p1 });
    const bad = await call("spec_doctor", { all: "yes", projectDir: p1 });
    const off = await call("spec_doctor", { all: false, projectDir: p1 });
    const on = await call("spec_doctor", { all: true, projectDir: p1 });
    const one = await call("spec_doctor", { all: false, name: "cart", projectDir: p1 });
    const empty = path.join(tmp, "proj-garden-empty");
    fs.mkdirSync(empty);
    const none = await call("spec_doctor", { all: true, projectDir: empty });
    const tl = (await rpc("tools/list", {})).result.tools.find((t) => t.name === "spec_doctor");
    all("1.43 garden: spec_doctor {all: true} is the garden (the same result as the engine's), {} and {all: false} still refuse missing-arguments [name], a name beside all: true is inapplicable, all: \"yes\" invalid, {all: false, name} the feature's doctor; no .specs/ → an error; the schema's `all` is a boolean and the tool requires nothing itself (the feature mode requires name) (got " +
      js([noName.p.code, noName.p.missing, both.p.code, both.p.inapplicable, bad.p.code, off.p.code, none.p.ok]) + ")", {
      missing: () => noName.isError && noName.p.code === "missing-arguments" && js(noName.p.missing) === js(["name"]) && off.isError && js(off.p.missing) === js(["name"]),
      inapplicable: () => both.isError && both.p.code === "inapplicable-arguments" && js(both.p.inapplicable) === js(["name"]),
      invalid: () => bad.isError && bad.p.code === "invalid-arguments",
      garden: () => !on.isError && js(on.p) === js(S.garden(p1)),
      doctor: () => !one.isError && one.p.feature === "cart" && Array.isArray(one.p.checks),
      noSpecs: () => none.p.ok === false && typeof none.p.error === "string",
      schema: () => tl.inputSchema.properties.all.type === "boolean" && tl.inputSchema.required === undefined && /`all: true` \(no name\)/.test(tl.description),
    });
  }
};
