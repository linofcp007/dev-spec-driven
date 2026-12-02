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

exports.run = async ({ ok, all, eq, rpc, payload, S, tmp, fsCalls, cliIn, require, __dirname }) => {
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
  const moreTasks = (p, slug, impl, verify4) => { // verify4: task 4's _Verify:_ (default the runnable RUN), or (1.44) i → task i's (null: RUN)
    const f = path.join(p, ".specs", slug, "tasks.md"), t = rd(f), ck = t.indexOf("**Checkpoint:**");
    let add = "";
    for (let i = 2; i <= 4; i++) add += "- [ ] " + i + ". [US1] step " + i + "\n  - _Requirements: US-1.AC-1_\n  - _Implements: " + impl[i % impl.length] + "_\n  - _Verify: " + (typeof verify4 === "function" ? verify4(i) || RUN : i === 4 && verify4 ? verify4 : RUN) + "_\n";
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
  const approveAll = (p, slug, upTo, roles) => { // roles: {phase: [role…]} — a phase signed off per role, each role in turn
    for (let i = 0; i < 12; i++) {
      const next = (S.specDoctor(p, slug).pendingGates || [])[0];
      if (!next || next === upTo) return;
      for (const role of (roles && roles[next]) || [null]) {
        const r = S.approvePhase(p, slug, next, "t", role ? { role } : {});
        if (r.ok === false) throw new Error("fixture: " + slug + " " + next + " refused: " + js(r.failing || r.error));
      }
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
        // 1.43 fix 2 (R2-GARDEN-07): one runnable line PER named feature, never one `command` a batch would run
        js(items.find((it) => it.code === "prune").commands) === js(["/spec-review search prune"]) && !("command" in items.find((it) => it.code === "prune")) &&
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
      // 1.43 fix 1 (R1-GARDEN-05, GPROSE-08): the first feature's runnable line; the text says the pass runs per feature and that a
      // finished one reopens, in each language
      // (1.44 GLEFT-5: the label carries the count; the command names the feature)
      prune: () => lines.includes("  #13 " + G().what.prune(1) + " → /spec-review search prune") &&
        /runs per feature[^)]*a finished one reopens/.test(G().what.prune(1)) && /uma feature de cada vez[^)]*é reaberta/.test(G("pt").what.prune(1)) &&
        /función a función[^)]*se reabre/.test(G("es").what.prune(1)),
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
      heading: () => js(tv(gHead)) === js([{ tier: "advice", code: "test-value", features: ["pagamentos"], file: ".specs/steering/testing-standards.md", command: "/spec-setup" }]),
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
    const dgLine = (sub) => 'node "' + path.join(cliDir, "dev-guardian.mjs").replace(/\\/g, "/") + '" ' + sub + " --project .";
    all("1.43 garden: dev-guardian — a project with .guardian/ and no gate gets the offer (advice, its own text and init line, never in doFirst); `guardian` says whether it is installed (the command runs its checkup from it), its runnable `status` and `dashboard` lines, and the report says so (got " + js(g2.guardian) + ")", {
      offer: () => offer.tier === "advice" && offer.text === I.msg("en").guardian.offer(false, true) && offer.command === DS + " init --guardian" && !g1.doFirst.some((i) => g1.items[i] === offer),
      // 1.43 fix 1: its runnable status line; fix 2 (R1-XPLUG-02): its `dashboard` line — every open finding with its fingerprint, local
      flags: () => js(g1.guardian) === js({ installed: false, gate: false }) && js(g2.guardian) === js({ installed: true, gate: false, status: dgLine("status"), dashboard: dgLine("dashboard") }),
      said: () => S.gardenLines(g2).includes(G().guardian) && !S.gardenLines(g1).includes(G().guardian),
      esAlone: () => /\(doctor --all por sí solo no ejecuta ningún escáner\)/.test(G("es").guardian), // 1.43 fix 1 (GPROSE-10): "alone", never "only"
    });
  }

  // --- 1.43 fix 1 (R1-GARDEN-01): a phase signed off per role (meta.approvalRoles) — the approve step, the fast-forward and the finished
  // sign-off name the role next_action's `role` names (the first one missing, or — every role signed apart, no approval — the one that
  // signs again; a stale sign-off: the first one missing), and spec_approve takes each line as written -----------------------------------
  {
    const ROLES = { requirements: ["product", "tech"], execution: ["qa", "lead"] };
    const pR = path.join(tmp, "proj-garden-roles");
    fs.mkdirSync(pR);
    S.initProject(pR, ["core"], "en", { checks: { test: RUN }, approvalRoles: ROLES });
    const mk = (p, name, size) => { const c = S.createFeature(p, { name, tracks: ["core"], summary: name, size }); if (!c.ok) throw new Error(js(c)); return c.slug; };
    const shipped = (p, name, roles) => { const s = mk(p, name, "s"), I = ["src/" + s + ".js"]; fill(p, s, PLAN, I); writeCode(p, s, I); approveAll(p, s, "execution", roles); tickAll(p, s); finish(p, s); return s; };
    const planned = (name) => { const s = mk(pR, name, "m"); fill(pR, s, ["classification.md", "requirements.md"], ["src/" + name + ".js"]); S.approvePhase(pR, s, "classification", "t"); return s; };
    planned("login"); planned("profile");
    S.approvePhase(pR, "profile", "requirements", "t", { role: "product" });
    shipped(pR, "search", ROLES); shipped(pR, "billing", ROLES);
    S.approvePhase(pR, "billing", "execution", "t", { role: "qa" });
    fill(pR, mk(pR, "checkout", "s"), PLAN, ["src/checkout.js"]); // every artifact filled: the fast-forward, once requirements has one role
    const gR = garden(pR);
    // the roles shrink to one per phase: login's / profile's product and billing's qa sign-offs, recorded apart, now complete the phase
    // with no approval (two merged branches) — one of them signs again; a sign-off older than a later approval: the first one missing
    const pR2 = path.join(tmp, "proj-garden-roles2");
    fs.cpSync(pR, pR2, { recursive: true });
    S.approvePhase(pR2, "login", "requirements", "t", { role: "product" }); // two roles yet: it waits for tech
    const rmF = path.join(pR2, ".specs", "roadmap.json"), rm = JSON.parse(rd(rmF));
    rm.meta.approvalRoles = { requirements: ["product"], execution: ["qa"] };
    fs.writeFileSync(rmF, js(rm));
    const ONE = { requirements: ["product"], execution: ["qa"] };
    const report = shipped(pR2, "report", ONE);
    S.approvePhase(pR2, report, "execution", "t", { role: "qa" });
    fs.appendFileSync(path.join(pR2, ".specs", report, "requirements.md"), "\nOne more line after the sign-off.\n");
    S.approvePhase(pR2, report, "requirements", "t", { role: "product" });
    finish(pR2, report);
    const gR2 = garden(pR2);
    const cmd = (g, f) => (g.items.find((it) => it.code === "next" && it.feature === f) || {}).command;
    const RE_ROLE_LINE = /^\/approve (\S+) (\S+) --role (\S+)$/;
    const taken = [[gR, pR], [gR2, pR2]].flatMap(([g, p]) => g.items.filter((it) => it.code === "next" && RE_ROLE_LINE.test(it.command)).map((it) => {
      const [, f, ph, role] = RE_ROLE_LINE.exec(it.command);
      return [it.command, S.approvePhase(p, f, ph, "t", { role, dryRun: true }).ok];
    }));
    all("1.43 fix 1 (R1-GARDEN-01): a phase signed off per role — the approve step names its first missing role, the finished sign-off too, the fast-forward its role; every role signed apart with no approval → the one that signs again (next_action's `role`); a sign-off older than a later approval → the first role missing; spec_approve takes every such line as written (a dry run) (got " +
      js({ gR: gR.items.filter((it) => it.code === "next").map((it) => it.command), gR2: gR2.items.filter((it) => it.code === "next").map((it) => it.command), taken }) + ")", {
      approve: () => cmd(gR, "login") === "/approve login requirements --role product" && cmd(gR, "profile") === "/approve profile requirements --role tech",
      finished: () => cmd(gR, "search") === "/approve search execution --role qa" && cmd(gR, "billing") === "/approve billing execution --role lead",
      fastForward: () => cmd(gR2, "checkout") === "/approve checkout --through tasks --role product",
      complete: () => cmd(gR2, "login") === "/approve login requirements --role product" && S.nextAction(pR2, "login").signoffsComplete === true &&
        cmd(gR2, "billing") === "/approve billing execution --role qa" && S.nextAction(pR2, "billing").signoffsComplete === true,
      stale: () => cmd(gR2, report) === "/approve report execution --role qa" && S.nextAction(pR2, report).signOff === "stale",
      field: () => S.nextAction(pR, "profile").role === "tech" && S.nextAction(pR2, "profile").role === "product" && S.nextAction(p1, "search").role === undefined,
      taken: () => taken.length >= 6 && taken.every(([, ok]) => ok !== false),
    });
  }

  // --- 1.43 fix 1 (R1-GARDEN-02 / -03): the verify step's task — +port's held anchor and its re-check, a task with no runnable _Verify:_
  // (a manual check: its run recorded by hand; +port's held anchor: its plan change first), a spike's investigate task, a stale sign-off,
  // and a label that is its command's head (/spec-finish: said once) -----------------------------------------------------------------
  {
    const pV = path.join(tmp, "proj-garden-verify");
    fs.mkdirSync(pV);
    S.initProject(pV, ["core"], "en", { checks: { test: RUN } });
    const man = S.createFeature(pV, { name: "Manual", tracks: ["core"], summary: "a manual check", size: "s" }).slug, mI = ["src/manual.js"];
    fill(pV, man, PLAN, mI); moreTasks(pV, man, mI, "[manual: walked through on staging, signed in docs/qa.md]"); writeCode(pV, man, mI); approveAll(pV, man);
    tickAll(pV, man, 3);
    S.completeTask(pV, man, 4, { command: "a walkthrough", exitCode: 1, summary: "the flow broke at step 3" }); // refused, recorded
    S.completeTask(pV, man, 4, { summary: "walked through on staging" }); // ticked by a note: its latest run failed, no _Verify:_ to re-run
    const PORT = (bVerify, extra) => "# Tasks: Port fixture\n\n## Story US-1 — Behaviour Baseline (before the port)\n- [ ] 1. [US1] Record the baseline\n  - _Requirements: US-1.AC-36, US-1.AC-37_\n  - _Implements: tests/baseline/cases.json_\n" + bVerify +
      "\n## Story US-1 (P1 — MVP)\n- [ ] 2. [US1] Port the parser\n  - _Requirements: US-1.AC-1, US-1.AC-2, US-1.AC-3, US-1.AC-4_\n  - _Implements: src/parser.js_\n  - _Verify: node verify-2.js_\n" +
      "\n## Story US-1 — Differential Check (the port's proof)\n- [ ] 3. [US1] Differential check over the corpus\n  - _Requirements: US-1.AC-36, US-1.AC-37_\n  - _Verify: node verify-3.js_\n" +
      "\n## Story US-2 (P2)\n- [ ] 4. [US2] Clearer error messages\n  - _Requirements: US-2.AC-1, US-1.AC-36_\n  - _Implements: src/errors.js_\n  - _Verify: node verify-4.js_\n" + (extra || "");
    const port = (name, bVerify, extra) => { // every phase before execution approved (forced where the port plan's gate refuses, as the port-order suite does)
      const f = S.createFeature(pV, { name, tracks: ["port"], summary: name });
      fill(pV, f.slug, ["classification.md", "requirements.md", "design.md", "test-plan.md", "quickstart.md", "checklist.md"], ["src/parser.js"]);
      fs.writeFileSync(path.join(f.dir, "tasks.md"), PORT(bVerify, extra));
      for (let i = 0; i < 12; i++) {
        const ph = (S.specDoctor(pV, f.slug).pendingGates || [])[0];
        if (!ph || ph === "execution") break;
        if (S.approvePhase(pV, f.slug, ph, "t").ok === false) S.approvePhase(pV, f.slug, ph, "t", { force: true });
      }
      return f.slug;
    };
    writeCode(pV, "port", ["tests/baseline/cases.json", "src/parser.js", "src/errors.js", "src/merged.js"]);
    const wait = () => { const until = Date.now() + 4; while (Date.now() < until) { /* distinct instants: the re-check compares run times */ } };
    const held = port("Held", "  - _Verify: node verify-1.js_\n");
    S.completeTask(pV, held, 1, { command: "node verify-1.js --record", exitCode: 0, summary: "ok" }); // another command: ticked, unverified
    const nov = port("Held nov", "");
    S.completeTask(pV, nov, 1, { summary: "baseline recorded" });
    // 1.44 (GLEFT-3, R3-GARDEN-04): the same two anchors with a "1." merged in from another branch — the anchor's number shared: the
    // renumbering (next_action's held note, the garden's item), never `done <f> 1 --run` (the fence refused it with the same line)
    const MERGED = "- [ ] 1. [US2] A task merged in from another branch, numbered 1\n  - _Requirements: US-2.AC-1_\n  - _Implements: src/merged.js_\n  - _Verify: node verify-m.js_\n";
    const heldSh = port("Held shared", "  - _Verify: node verify-1.js_\n", MERGED);
    S.completeTask(pV, heldSh, 1, { command: "node verify-1.js --record", exitCode: 0, summary: "ok" }); // the anchor (the first open copy): unverified
    const novSh = port("Held nov shared", "", MERGED);
    S.completeTask(pV, novSh, 1, { summary: "baseline recorded" });
    const re = port("Recheck", "  - _Verify: node verify-1.js_\n");
    for (const n of [1, 2, 3, 4]) { wait(); S.completeTask(pV, re, n, { command: "node verify-" + n + ".js", exitCode: 0, summary: "ok" }); }
    const spike = S.createFeature(pV, { name: "Cache options", tracks: ["core"], summary: "which cache", kind: "spike" }).slug;
    fill(pV, spike, ["spike.md"], ["src/x.js"]);
    const gV = garden(pV), lV = S.gardenLines(gV);
    const pSt = copy(); // search signed off, then its requirements edited, approved again and finished again: the sign-off is older
    S.approvePhase(pSt, "search", "execution", "t");
    fs.appendFileSync(path.join(pSt, ".specs", "search", "requirements.md"), "\nOne more line after the sign-off.\n");
    S.approvePhase(pSt, "search", "requirements", "t");
    finish(pSt, "search");
    const gSt = garden(pSt), lSt = S.gardenLines(gSt);
    const pFin = copy(); // cart's last tasks run: its finish step, whose label is the command's head
    tickAll(pFin, "cart");
    const gFin = garden(pFin), lFin = S.gardenLines(gFin);
    const item = (g, f) => g.items.find((it) => it.code === "next" && it.feature === f) || {};
    const at = (g, f) => g.items.indexOf(item(g, f)) + 1;
    const SL = I.msg("en").claudeCode.statusLine.steps;
    all("1.43 fix 1 (R1-GARDEN-02 / -03): +port's held anchor → its task and `done --run`; without a runnable _Verify:_ → /spec <f> tasks (the plan change next_action names first); the re-check → the differential check's task; a manual _Verify:_ → `done --cmd \"<the command you ran>\" --exit <its exit code>` as next_action names it (fix 2: never a pre-filled exit); a spike at its investigate task → the task and /spec-spike; a stale sign-off → signOff \"stale\" and the label's \"again\"; /spec-finish said once (got " +
      js({ v: gV.items.filter((it) => it.code === "next"), st: item(gSt, "search"), fin: lFin.filter((l) => / cart — /.test(l)) }) + ")", {
      held: () => js(item(gV, held)) === js({ tier: "trust", code: "next", feature: held, step: "verify", task: 1, held: true, command: DS + " done held 1 --run" }),
      heldPlan: () => js(item(gV, nov)) === js({ tier: "trust", code: "next", feature: nov, step: "verify", task: 1, runnable: false, held: true, command: "/spec held-nov tasks" }) &&
        S.nextAction(pV, nov).held === true && S.nextAction(pV, nov).runnable === false && S.nextAction(pV, held).runnable === undefined,
      recheck: () => js(item(gV, re)) === js({ tier: "trust", code: "next", feature: re, step: "verify", task: 3, command: DS + " done recheck 3 --run" }),
      manual: () => js(item(gV, man)) === js({ tier: "trust", code: "next", feature: man, step: "verify", task: 4, runnable: false, command: DS + ' done manual 4 --cmd "<the command you ran>" --exit <its exit code>' }) &&
        S.nextAction(pV, man).runnable === false && S.nextAction(pV, man).held === undefined,
      spike: () => js(item(gV, spike)) === js({ tier: "next", code: "next", feature: spike, step: "implement", task: 1, command: "/spec-spike " + spike }) &&
        lV.includes("  #" + at(gV, spike) + " " + spike + " — " + SL.implement({ task: 1 }) + " → /spec-spike " + spike),
      // 1.43 fix 2 (R2-GARDEN-01): the manual task's line says what to do — write its command first, or record the run made — never
      // "verify task 4"; the held anchor keeps "verify task 1" (its plan change is the command)
      labels: () => ["held", "held-nov", "recheck"].every((f) => lV.some((l) => l.startsWith("  #" + at(gV, f) + " " + f + " — " + SL.verify({ task: item(gV, f).task }) + " → "))) &&
        lV.includes("  #" + at(gV, man) + " manual — " + G().what.noRunnable(4, "manual") + " → " + item(gV, man).command) && !lV.some((l) => l.includes(" manual — " + SL.verify({ task: 4 }))),
      stale: () => js(item(gSt, "search")) === js({ tier: "next", code: "next", feature: "search", step: "finished", signOff: "stale", command: "/approve search execution" }) &&
        lSt.some((l) => l.endsWith(" search — " + SL["sign-off"]({ again: true }) + " → /approve search execution")) && SL["sign-off"]({ again: true }) !== SL["sign-off"]({ again: false }),
      finishOnce: () => item(gFin, "cart").step === "finish" && lFin.includes("  #" + at(gFin, "cart") + " cart — /spec-finish cart") && SL.finish({ again: false }) === "/spec-finish",
      // 1.43 fix 2 (R2-GARDEN-07): two +tdd features ready (cart's tasks all done now, search finished) → one prune line each, the CLI too
      pruneEach: () => js((gFin.items.find((it) => it.code === "prune") || {}).commands) === js(["/spec-review cart prune", "/spec-review search prune"]) &&
        lFin.some((l) => l.endsWith(G().what.prune(2) + " → /spec-review cart prune · /spec-review search prune")), // 1.44 GLEFT-5: the count
    });
    // 1.43 fix 3 (R3-GARDEN-08): the CLI prints at most five of the prune item's runnable lines and names the rest ("N more: <features>"
    // — the bound says what it hides); `commands` keeps every one. gFin's report with seven, then five, ready features in place of its two.
    const pruneWith = (names, lang) => {
      const g = JSON.parse(js(gFin)), pr = g.items.find((it) => it.code === "prune");
      Object.assign(pr, { features: names, commands: names.map((f) => "/spec-review " + f + " prune") });
      return S.gardenLines(g, lang).filter((l) => l.includes(G(lang).what.prune(names.length))); // 1.44 GLEFT-5: the label is the count
    };
    const seven = ["f1", "f2", "f3", "f4", "f5", "f6", "f7"], cmds = (list) => list.map((f) => "/spec-review " + f + " prune").join(" · ");
    const l7 = pruneWith(seven), l5 = pruneWith(seven.slice(0, 5)), l7pt = pruneWith(seven, "pt");
    // 1.44 (GLEFT-5): the label carries the COUNT — the commands and "N more: <features>" name each feature exactly once (it named every
    // one in the label, then again in its line or in "N more"). Fails on 1.43.0: each of f1…f7 occurs twice.
    const occurs = (l, f) => l.split(/[\s,]+/).filter((w) => w === f).length; // the line's words: "/spec-review f1 prune · … 2 more: f6, f7"
    all("1.43 fix 3 (R3-GARDEN-08): the prune line prints at most five runnable lines, then \"N more: <features>\" — the features each hidden line names; five print whole; the count's words in each language; 1.44 (GLEFT-5): the label is the count, each feature named once (got " + js([l7, l5]) + ")", {
      bound: () => l7.length === 1 && l7[0].endsWith(G().what.prune(7) + " → " + cmds(seven.slice(0, 5)) + " · " + G().what.pruneMore(2, "f6, f7")) &&
        G().what.pruneMore(2, "f6, f7") === "2 more: f6, f7",
      five: () => l5.length === 1 && l5[0].endsWith(G().what.prune(5) + " → " + cmds(seven.slice(0, 5))) && !/ more: /.test(l5[0]),
      langs: () => l7pt.length === 1 && l7pt[0].endsWith(" · mais 2: f6, f7") && G("pt-BR").what.pruneMore(2, "a") === "mais 2: a" && G("es").what.pruneMore(2, "a") === "2 más: a",
      once: () => l7.length === 1 && l7pt.length === 1 && seven.every((f) => occurs(l7[0], f) === 1 && occurs(l7pt[0], f) === 1),
      count: () => ["en", "pt", "pt-BR", "es"].every((l) => G(l).what.prune(7).startsWith("7 ") && !G(l).what.prune(7).includes("f1")),
    });

    // 1.43 fix 2 (R2-GARDEN-01, HIGH): no surface prints a pre-filled passing run. The manual task (its latest run FAILED, then a note
    // ticked it): the garden's item and next_action's recommendation name the SAME line (i18n.recordRunLine, one writer) — run exactly
    // as printed (its words as a shell would split them, no shell: one starts at `<` anyway — a redirection) it refuses and records
    // nothing; the trust item and spec_finish's blocker stay. Every language's recommendation: no `--exit 0`, no `exitCode: 0`.
    const pRun = path.join(tmp, "proj-garden-runline");
    fs.cpSync(pV, pRun, { recursive: true });
    const recOf = (p) => S.nextAction(p, man).recommendation;
    const naLine = (recOf(pRun).match(/\((node "[^"]*" done [^)]*)\)/) || [])[1] || "";
    const runLine = I.recordRunLine(man, 4);
    const argvOf = (line) => [...line.matchAll(/"([^"]*)"|(\S+)/g)].map((m) => (m[1] != null ? m[1] : m[2]));
    const asPrinted = (line) => { const a = argvOf(line); return a[0] === "node" && a[1] === I.DEV_SPEC_SCRIPT ? cliIn(a.slice(2), { cwd: pRun, env: process.env }) : { status: "not a CLI line" }; };
    const snap = () => rd(pRun, ".specs", man, ".state.json") + rd(pRun, ".specs", man, "tasks.md");
    const before = snap();
    const gItem = item(garden(pRun), man);
    const ranItem = asPrinted(gItem.command || ""), ranRec = asPrinted(naLine);
    const after = snap(), gAfter = item(S.garden(pRun), man), fin = S.finishFeature(pRun, man);
    const verifyText = ["en", "pt", "pt-BR", "es"].map((l) => S.msg(l).next.verify("f", "#4", 4, false));
    all("1.43 fix 2 (R2-GARDEN-01): a task with no runnable _Verify:_ — the garden's item and next_action's recommendation name ONE line, `done <f> <n> --cmd \"<the command you ran>\" --exit <its exit code>` beside the plan change; run as printed it refuses and records nothing (both surfaces); the trust item and the finish blocker stay; no language pre-fills an exit code (got " +
      js({ item: gItem.command, naLine, ranItem: [ranItem.status, String(ranItem.stderr || "").slice(0, 120)], ranRec: ranRec.status, after: gAfter.step, fin: [fin.readyToFinish, fin.unverified] }) + ")", {
      oneLine: () => gItem.command === runLine && naLine === runLine && recOf(pRun).includes("(a plan change: /spec manual tasks)"),
      refusesItem: () => ranItem.status === 1,
      refusesRec: () => ranRec.status === 1,
      recordsNothing: () => after === before,
      trustStays: () => gAfter.tier === "trust" && gAfter.step === "verify" && gAfter.command === runLine,
      finishBlocks: () => fin.readyToFinish === false && js(fin.unverified) === js([4]),
      noPrefill: () => verifyText.every((t) => t.includes(I.recordRunLine("f", 4)) && !/--exit 0\b|exitCode: 0\b/.test(t) && t.includes("/spec f tasks") && /spec_complete_task \{name: "f", number: 4, evidence: \{command, exitCode\}\}/.test(t)),
    });
  }

  // --- 1.43 fix 2 (R2-GARDEN-04): a task number two tasks share — `done <f> <n>` reaches only one of them (resolveTask: the first open
  // copy, else the first), so no item names it for that number: the renumbering next_action names (`/spec <f> tasks`, the plan change).
  // orders: the reviewer's shape — the first "2." open, a second "2." ticked by hand, the tasks approved again (`done orders 2 --run`
  // ticked the OPEN one and the item repeated); pay: every task ticked, then two "2." (the verify step); ship: the same, the FIRST copy's
  // own latest run failed — next_action named `done ship 2 --run` (its reason code was failed-run), it names the renumbering now -------
  {
    const pD = path.join(tmp, "proj-garden-dup");
    fs.mkdirSync(pD);
    S.initProject(pD, ["core"], "en", { checks: { test: RUN } });
    const dupOf = (name) => {
      const s = S.createFeature(pD, { name, tracks: ["core"], summary: name, size: "s" }).slug, I2 = ["src/" + name + "/a.js", "src/" + name + "/b.js"];
      fill(pD, s, PLAN, I2); moreTasks(pD, s, I2); writeCode(pD, s, I2); approveAll(pD, s);
      return s;
    };
    const tf = (s) => path.join(pD, ".specs", s, "tasks.md");
    const renumber = (s, from, to) => { // a hand edit: task 3 becomes a second "2.", then the tasks approved again (the gate passes)
      fs.writeFileSync(tf(s), rd(tf(s)).replace(from, to));
      const a = S.approvePhase(pD, s, "tasks", "t");
      if (a.ok === false) throw new Error("fixture: re-approve " + s + " " + js(a.failing || a.error));
    };
    const orders = dupOf("Orders");
    tickAll(pD, orders, 1);
    renumber(orders, "- [ ] 3. [US1] step 3", "- [x] 2. [US1] step 3");
    const pay = dupOf("Pay");
    tickAll(pD, pay);
    renumber(pay, "- [x] 3. [US1] step 3", "- [x] 2. [US1] step 3");
    const ship = dupOf("Ship");
    tickAll(pD, ship);
    S.completeTask(pD, ship, 2, { command: RUN, exitCode: 1, summary: "1 failing" }); // refused, recorded: the first copy's own failed run
    renumber(ship, "- [x] 3. [US1] step 3", "- [x] 2. [US1] step 3");
    // 1.43 fix 3 (R3-GARDEN-01), mid-execution, the first "2." open and a second "2." ticked by hand in each: first — the reviewer's E6
    // (task 1's re-run failed) and #4 ticked by hand; later — E5 (task 4's re-run failed: the unique task listed AFTER the shared one);
    // copy — the first "2." verified, so only the shared number is unverified (its own reason, duplicate-number)
    const first = dupOf("First");
    tickAll(pD, first, 1);
    S.completeTask(pD, first, 1, { command: RUN, exitCode: 1, summary: "1 failing" });
    fs.writeFileSync(tf(first), rd(tf(first)).replace("- [ ] 4. [US1] step 4", "- [x] 4. [US1] step 4"));
    renumber(first, "- [ ] 3. [US1] step 3", "- [x] 2. [US1] step 3");
    const later = dupOf("Later");
    tickAll(pD, later, 1);
    S.completeTask(pD, later, 4, { command: RUN, exitCode: 0, summary: "ok" });
    S.completeTask(pD, later, 4, { command: RUN, exitCode: 1, summary: "1 failing" });
    renumber(later, "- [ ] 3. [US1] step 3", "- [x] 2. [US1] step 3");
    const copyF = dupOf("Copy");
    tickAll(pD, copyF, 2);
    renumber(copyF, "- [ ] 3. [US1] step 3", "- [x] 2. [US1] step 3");
    const before = [orders, pay, ship].map((s) => rd(tf(s)) + rd(pD, ".specs", s, ".state.json")).join("\n");
    const gD = garden(pD), lD = S.gardenLines(gD);
    const of = (f, code) => gD.items.find((it) => it.feature === f && it.code === code) || {};
    const doneLine = (f) => gD.items.filter((it) => it.feature === f && /\bdone \S+ 2\b/.test([it.command].concat(it.commands || []).join(" ")));
    const naShip = S.nextAction(pD, ship), naPay = S.nextAction(pD, pay);
    all("1.43 fix 2 (R2-GARDEN-04): a task number two tasks share → no item names `done <f> 2`: the unverified item mid-execution (the first copy open, the second ticked by hand) and the verify step (both ticked; the first copy's own run failed too) name the renumbering, `/spec <f> tasks`, as next_action does; its CLI lines say why; nothing written (got " +
      js({ orders: [of(orders, "unverified"), of(orders, "next").command], pay: of(pay, "next"), ship: [of(ship, "next").command, naShip.recommendation.slice(0, 160)] }) + ")", {
      unverified: () => js(of(orders, "unverified")) === js({ tier: "trust", code: "unverified", feature: orders, tasks: [{ number: 2, reason: "no-evidence" }], renumber: [2], command: "/spec orders tasks" }),
      implementStays: () => js(of(orders, "next")) === js({ tier: "next", code: "next", feature: orders, step: "implement", task: 2, command: "/executeTask orders" }),
      verifyStep: () => js(of(pay, "next")) === js({ tier: "trust", code: "next", feature: pay, step: "verify", task: 2, renumber: [2], command: "/spec pay tasks" }) &&
        /two tasks are numbered 2/.test(naPay.recommendation) && naPay.recommendation.includes("(a plan change: /spec pay tasks;"),
      firstCopyFailed: () => naShip.step === "verify" && /two tasks are numbered 2/.test(naShip.recommendation) && !/done ship 2 --run/.test(naShip.recommendation) &&
        of(ship, "next").command === "/spec ship tasks" && /\(latest run failed\)/.test(naShip.recommendation),
      noDoneLine: () => [orders, pay, ship].every((f) => !doneLine(f).length),
      lines: () => lD.includes("  #" + (gD.items.indexOf(of(orders, "unverified")) + 1) + " orders — " + G().what.renumber("#2", "orders")) &&
        lD.includes("  #" + (gD.items.indexOf(of(pay, "next")) + 1) + " pay — " + G().what.renumber("#2", "pay")),
      readOnly: () => [orders, pay, ship].map((s) => rd(tf(s)) + rd(pD, ".specs", s, ".state.json")).join("\n") === before,
    });
    // 1.43 fix 3 (R3-GARDEN-01): only the SHARED number gets the renumbering — every other task keeps its reason and its `done` line
    // (the item's command: the first unique number's; `/spec <f> tasks` only when every unverified number is shared)
    const U = I.msg("en").upgrade.item;
    const lineOf = (f) => "  #" + (gD.items.indexOf(of(f, "unverified")) + 1) + " " + f + " — ";
    const hasLine = (f, rest) => lD.includes(lineOf(f) + rest);
    all("1.43 fix 3 (R3-GARDEN-01): a shared number renumbers only itself — the unverified item keeps every other task's reason and its `done` line (E6: \"#1 (latest run failed)\" and `done first 1 --run`, #4 too; E5: the failing #4 after the shared #2 → `done later 4 --run`); a shared number alone: its own reason, the renumbering (got " +
      js({ first: of(first, "unverified"), later: of(later, "unverified").command, copy: of(copyF, "unverified"), lines: lD.filter((l) => / (?:first|later|copy) — /.test(l)).slice(0, 3) }) + ")", {
      e6: () => js(of(first, "unverified")) === js({ tier: "trust", code: "unverified", feature: first,
        tasks: [{ number: 1, reason: "failed-run" }, { number: 2, reason: "no-evidence" }, { number: 4, reason: "no-evidence" }], renumber: [2], command: DS + " done first 1 --run" }),
      e6Line: () => hasLine(first, U.verify("#1 (latest run failed), #4", first) + " — " + G().what.renumber("#2", first) + " → " + DS + " done first 1 --run"),
      e5: () => js(of(later, "unverified").renumber) === js([2]) && of(later, "unverified").command === DS + " done later 4 --run" &&
        hasLine(later, U.verify("#4 (latest run failed)", later) + " — " + G().what.renumber("#2", later) + " → " + DS + " done later 4 --run"),
      sharedOnly: () => js(of(copyF, "unverified")) === js({ tier: "trust", code: "unverified", feature: copyF, tasks: [{ number: 2, reason: "duplicate-number" }], renumber: [2], command: "/spec copy tasks" }) &&
        hasLine(copyF, G().what.renumber("#2 (" + I.msg("en").evidenceGate.reason["duplicate-number"] + ")", copyF)),
      noDoneShared: () => [first, later, copyF].every((f) => !doneLine(f).length),
    });

    // 1.43 fix 3 (R3-GARDEN-05): the shared numbers read the WHOLE tasks.md, as `done` (resolveTask) and doctor's duplicate-tasks do.
    // off: core + ui, the ui track removed (its tasks 2 and 3 stay on disk, inactive), a core "2." written by hand after them; task 1
    // run, the core "2." ticked by hand — the active view repeats no number, yet `done off 2` resolves to the ui "2." (the first open)
    const pOff = path.join(tmp, "proj-garden-dup-off");
    fs.mkdirSync(pOff);
    S.initProject(pOff, ["core"], "en", { checks: { test: RUN } });
    const offF = S.createFeature(pOff, { name: "Off", tracks: ["core", "ui"], summary: "off", size: "s" });
    const off = offF.slug, oF = path.join(offF.dir, "tasks.md");
    fill(pOff, off, PLAN, ["src/off/a.js"]); writeCode(pOff, off, ["src/off/a.js"]);
    S.removeTrack(pOff, off, "ui");
    fs.writeFileSync(oF, rd(oF).replace(/\s*$/, "") + "\n\n## Story US-1 (P1 — MVP, part 2)\n- [ ] 2. [US1] Core step two, written by hand after the ui track was removed\n" +
      "  - _Requirements: US-1.AC-1_\n  - _Implements: src/off/a.js_\n  - _Verify: " + RUN + "_\n");
    approveAll(pOff, off);
    tickAll(pOff, off, 1);
    fs.writeFileSync(oF, rd(oF).replace("- [ ] 2. [US1] Core step two", "- [x] 2. [US1] Core step two"));
    const gOff = garden(pOff), naOff = S.nextAction(pOff, off), docOff = S.specDoctor(pOff, off);
    const offNext = gOff.items.find((it) => it.feature === off && it.code === "next") || {};
    all("1.43 fix 3 (R3-GARDEN-05): a number a turned-off track's task shares — the whole tasks.md repeats it, the active view does not — next_action's verify step and the garden name the renumbering, as doctor's duplicate-tasks warns (got " +
      js({ step: naOff.step, task: naOff.task, rec: String(naOff.recommendation).slice(0, 140), item: offNext }) + ")", {
      shape: () => js(E.duplicateTaskNumbers(E.taskBlocks(rd(oF)))) === js([2]) && js(E.duplicateTaskNumbers(E.taskBlocks(E.activeTasks(rd(oF), E.detectTracks(offF.dir)) || ""))) === js([]),
      doctor: () => ((docOff.checks || []).find((c) => c.id === "duplicate-tasks") || {}).status === "warn",
      nextAction: () => naOff.step === "verify" && naOff.task === 2 && /two tasks are numbered 2/.test(naOff.recommendation) && !/done off 2 --run/.test(naOff.recommendation),
      garden: () => js(offNext) === js({ tier: "trust", code: "next", feature: off, step: "verify", task: 2, renumber: [2], command: "/spec off tasks" }),
    });
  }

  // --- 1.44 (GLEFT-1): the `unverified` item of a task whose _Verify:_ names no command, mid-execution (the step names another task, so
  // the trust fact is the item's own): its command was `done <f> <n> --run`, which refuses "no runnable _Verify:_" — a dead end. Now the
  // run made by hand (i18n.recordRunLine, next_action's writer: it refuses as printed) and `runnable: false` on the entry — a UNIQUE
  // number only (a shared one's copies may differ: its line is the renumbering); the label files it apart (noRunnableList), the group of
  // the task the command names first. by-hand: task 2 manual, a failed walkthrough then a note (latest run failed); reopened: its record
  // made stale (spec_impact --reopen's mark); mixed: a runnable #2 failed and a manual #3; hand-first: a manual #1 and a runnable #3;
  // shared-hand: a manual #1 and two "2." — the open first one manual, the ticked second runnable. Fails on 1.43.0: the commands are
  // `--run`, no entry carries `runnable`, no noRunnableList (refusesA: a parity row — both refuse, as printed).
  {
    const pM = path.join(tmp, "proj-garden-by-hand");
    fs.mkdirSync(pM);
    S.initProject(pM, ["core"], "en", { checks: { test: RUN } });
    const MANUAL = "[manual: walked through on staging, signed in docs/qa.md]";
    const tfM = (s) => path.join(pM, ".specs", s, "tasks.md");
    const mkM = (name, verifyOf, first) => { // first: task 1's _Verify:_ too (the scaffold's task, filled with RUN)
      const s = S.createFeature(pM, { name, tracks: ["core"], summary: name, size: "s" }).slug, impl = ["src/" + s + "/a.js"];
      fill(pM, s, PLAN, impl); moreTasks(pM, s, impl, verifyOf); writeCode(pM, s, impl);
      if (first) { const t = rd(tfM(s)), at = t.indexOf("- [ ] 1. "); fs.writeFileSync(tfM(s), t.slice(0, at) + t.slice(at).replace("_Verify: " + RUN + "_", () => "_Verify: " + first + "_")); }
      approveAll(pM, s);
      return s;
    };
    const walked = (s, n) => { // a failed walkthrough recorded (refused), then a note ticks it: its latest run failed
      S.completeTask(pM, s, n, { command: "a walkthrough", exitCode: 1, summary: "the flow broke at step 3" });
      const r = S.completeTask(pM, s, n, { summary: "walked through on staging" });
      if (r.ok === false) throw new Error("fixture: " + s + " #" + n + " " + r.error);
    };
    const byHand = mkM("By hand", (i) => (i === 2 ? MANUAL : null));
    tickAll(pM, byHand, 1); walked(byHand, 2);
    const reopened = mkM("Reopened", (i) => (i === 2 ? "[manual: checked by hand]" : null));
    tickAll(pM, reopened, 1);
    S.completeTask(pM, reopened, 2, { summary: "checked by hand" });
    { const st = path.join(pM, ".specs", reopened, ".state.json"), j = JSON.parse(rd(st)); j.evidence["2"].stale = true; fs.writeFileSync(st, js(j, null, 2)); }
    const mixed = mkM("Mixed", (i) => (i === 3 ? MANUAL : null));
    tickAll(pM, mixed, 2);
    S.completeTask(pM, mixed, 2, { command: RUN, exitCode: 1, summary: "1 failing" }); // refused, recorded: #2's re-run failed
    walked(mixed, 3);
    const handFirst = mkM("Hand first", null, MANUAL);
    walked(handFirst, 1);
    tickAll(pM, handFirst, 2); // #2, #3
    S.completeTask(pM, handFirst, 3, { command: RUN, exitCode: 1, summary: "1 failing" });
    const sharedHand = mkM("Shared hand", (i) => (i === 2 ? MANUAL : null), MANUAL);
    walked(sharedHand, 1);
    fs.writeFileSync(tfM(sharedHand), rd(tfM(sharedHand)).replace("- [ ] 3. [US1] step 3", "- [x] 2. [US1] step 3"));
    if (S.approvePhase(pM, sharedHand, "tasks", "t").ok === false) throw new Error("fixture: re-approve " + sharedHand);
    const before = [byHand, reopened, mixed, handFirst, sharedHand].map((s) => rd(tfM(s)) + rd(pM, ".specs", s, ".state.json")).join("\n");
    const gM = garden(pM), lM = S.gardenLines(gM);
    const un = (f) => gM.items.find((it) => it.feature === f && it.code === "unverified") || {};
    const lineOf = (f) => lM.find((l) => l.startsWith("  #" + (gM.items.indexOf(un(f)) + 1) + " " + f + " — ")) || "";
    const U = I.msg("en").upgrade.item, HAND = (list, f) => G().what.noRunnableList(list, f);
    const argvOf = (line) => [...line.matchAll(/"([^"]*)"|(\S+)/g)].map((m) => (m[1] != null ? m[1] : m[2]));
    const snapA = () => rd(tfM(byHand)) + rd(pM, ".specs", byHand, ".state.json");
    const snap0 = snapA(), argvA = argvOf(un(byHand).command || "");
    const ranA = argvA[0] === "node" && argvA[1] === I.DEV_SPEC_SCRIPT ? cliIn(argvA.slice(2), { cwd: pM, env: process.env }) : { status: "not a CLI line" };
    const snap1 = snapA();
    const shEntries = un(sharedHand).tasks || [];
    all("1.44 (GLEFT-1): a ticked task whose _Verify:_ names no command, mid-execution — the garden's `unverified` item names the run made by hand (recordRunLine, next_action's writer) and its entry carries `runnable: false` (a unique number only); its line files it under noRunnableList, the commanded task's group first; a runnable task keeps `done <f> <n> --run` (got " +
      js({ byHand: un(byHand), reopened: un(reopened).command, mixed: [un(mixed).command, lineOf(mixed)], handFirst: [un(handFirst).command, lineOf(handFirst)], shared: un(sharedHand), ranA: [ranA.status, String(ranA.stderr || "").slice(0, 100)] }) + ")", {
      itemA: () => js(un(byHand)) === js({ tier: "trust", code: "unverified", feature: byHand, tasks: [{ number: 2, reason: "failed-run", runnable: false }], command: I.recordRunLine(byHand, 2) }) &&
        S.nextAction(pM, byHand).step === "implement",
      lineA: () => lineOf(byHand) === "  #" + (gM.items.indexOf(un(byHand)) + 1) + " " + byHand + " — " + HAND("#2 (latest run failed)", byHand) + " → " + I.recordRunLine(byHand, 2),
      refusesA: () => ranA.status === 1 && snap1 === snap0, // parity: 1.43.0's `done by-hand 2 --run` refuses too (no runnable _Verify:_)
      itemB: () => un(reopened).command === I.recordRunLine(reopened, 2) && js((un(reopened).tasks || []).map((t) => [t.number, t.reason, t.runnable])) === js([[2, "stale-evidence", false]]),
      cKeeps: () => un(mixed).command === DS + " done mixed 2 --run" && js((un(mixed).tasks || []).map((t) => [t.number, t.runnable])) === js([[2, undefined], [3, false]]) &&
        lineOf(mixed).endsWith(" mixed — " + U.verify("#2 (latest run failed)", mixed) + " — " + HAND("#3 (latest run failed)", mixed) + " → " + DS + " done mixed 2 --run"),
      dFirst: () => un(handFirst).command === I.recordRunLine(handFirst, 1) &&
        lineOf(handFirst).endsWith(" hand-first — " + HAND("#1 (latest run failed)", handFirst) + " — " + U.verify("#3 (latest run failed)", handFirst) + " → " + I.recordRunLine(handFirst, 1)),
      // a shared number's entry carries no `runnable` (its ticked copy IS runnable; the open one is manual — "some copy" is no fact of it);
      // the unique manual #1 gets the run made by hand, the shared #2 the renumbering
      sharedNoKey: () => js(un(sharedHand).renumber) === js([2]) && un(sharedHand).command === I.recordRunLine(sharedHand, 1) &&
        shEntries.length === 2 && shEntries[0].number === 1 && shEntries[0].runnable === false && shEntries[1].number === 2 && !("runnable" in shEntries[1]),
      langs: () => ["pt", "pt-BR", "es"].every((l) => { const t = G(l).what.noRunnableList("#2", "f"); return t !== HAND("#2", "f") && t.includes("#2") && t.includes("/spec f tasks"); }),
      readOnly: () => [byHand, reopened, mixed, handFirst, sharedHand].map((s) => rd(tfM(s)) + rd(pM, ".specs", s, ".state.json")).join("\n") === before,
    });
  }

  // --- 1.43 fix 1 (R1-GARDEN-04): a `.specs` FILE is no .specs/ — the noSpecs answer, never a throw ----------------------------------
  {
    const pF = path.join(tmp, "proj-garden-specs-file"), pE = path.join(tmp, "proj-garden-specs-none");
    fs.mkdirSync(pF);
    fs.mkdirSync(pE);
    fs.writeFileSync(path.join(pF, ".specs"), "a file, not a folder\n");
    let gF;
    try { gF = S.garden(pF); } catch (e) { gF = { threw: String(e.message) }; }
    const gE = S.garden(pE);
    const viaMcp = await call("spec_doctor", { all: true, projectDir: pF });
    all("1.43 fix 1 (R1-GARDEN-04): a `.specs` file answers as a project without .specs/ — the same noSpecs error, over MCP too (got " + js([gF, viaMcp.isError, viaMcp.p]) + ")", {
      noSpecs: () => gF.ok === false && gF.error === gE.error.split(pE).join(pF) && gF.error !== gE.error,
      mcp: () => viaMcp.p.ok === false && viaMcp.p.error === gF.error,
    });
  }

  // --- the command differential: a next item's command is CONTAINED in next_action's recommendation for that feature, with a boundary —
  // an occurrence neither continued (a longer word or number: `done f 1` of `done f 12`) nor followed by a flag (`/approve f execution` of
  // `… --role qa`); prose or punctuation may follow (". ", " (CLI: …", " reads the code"), so a command that drops a trailing WORD (the
  // feature, a phase, `converge`, a flag's value) can still be found in the prose: the differential cannot hold a whole command, the
  // EXACT pins below do (1.43 fix 2, R2-GARDEN-02). Four on purpose: fill → the command that writes the artifact (the recommendation
  // names what to run after it); a fix with a refused gate → /spec-doctor (the recommendation names the approval after the fix — an
  // approval is never the command of a blocked item); +port's held anchor without a runnable _Verify:_ → /spec <f> tasks (the plan
  // change the recommendation names first); a spike → /spec-spike. ----------------------------------------------------------------------
  {
    const bad = [], steps = new Set(), shapes = [];
    const whole = (rec, c) => {
      for (let i = rec.indexOf(c); i >= 0; i = rec.indexOf(c, i + 1)) {
        const rest = rec.slice(i + c.length);
        if (!/^[\w-]/.test(rest) && !/^\s+--?\w/.test(rest)) return true;
      }
      return false;
    };
    for (const [p, g] of seen) {
      for (const it of g.items.filter((x) => x.code === "next")) {
        const n = S.nextAction(p, it.feature), rec = n.recommendation;
        const spike = n.kind === "spike", plan = n.runnable === false && n.held === true;
        const shape = (spike ? "spike:" : "") + it.step + (it.suite ? "+suite" : "") + (n.role ? "+role" : "") + (n.fastForward && it.step === "approve" ? "+ff" : "") +
          (n.runnable === false ? (plan ? "+plan" : "+cmd") : "") + (it.renumber ? "+renumber" : "");
        steps.add(shape);
        shapes.push([shape, it.feature, it.command]);
        const phase = it.file ? Object.keys(E.PHASE_FILE).find((ph) => E.PHASE_FILE[ph] === it.file) : null;
        const good = spike ? it.command === "/spec-spike " + it.feature
          : it.step === "fill" ? it.command === "/spec " + it.feature + (phase && phase !== "classification" ? " " + phase : "") && rec.includes(it.file)
            : it.step === "fix" && it.phase ? it.command === "/spec-doctor " + it.feature && rec.includes("/approve " + it.feature + " " + it.phase)
              : plan ? it.command === "/spec " + it.feature + " tasks" && rec.includes("tasks.md")
                : whole(rec, it.command);
        if (!good) bad.push([path.basename(p), it.feature, it.step, it.command, rec.slice(0, 200)]);
      }
    }
    all("1.43 garden: every next item's command is next_action's own for that feature — contained in its recommendation with a boundary (never a prefix followed by more of the word or by a flag) — over every garden of this file (" + seen.length + "), every step they reach (" + [...steps].sort().join(", ") + ") (got " + js(bad.slice(0, 4)) + ")", {
      reached: () => ["drift", "implement", "finished", "fill", "approve", "verify", "verify+suite", "finish", "re-review", "fix",
        "approve+role", "approve+role+ff", "approve+ff", "finished+role", "verify+plan", "verify+cmd", "verify+renumber", "verify+plan+renumber", "spike:implement"].every((s) => steps.has(s)),
      agree: () => !bad.length,
    });
    // 1.43 fix 2 (R2-GARDEN-02): the EXACT pins — one whole expected line per step shape the fixtures reach (a shape, a feature, its
    // line: every item of that shape and feature carries exactly it, and one exists). What the differential cannot hold: a dropped
    // trailing word (GE2 `converge`, GE3 the phase, GE4 `--phase`'s value, GE8 the feature) and a wrong role (GE1). Not reached by any
    // fixture: re-review without spec_impact phases (`/spec-doctor <f>`) and the tests step (`/spec <f> tests`).
    const EXACT = [
      ["drift", "invoices", "/spec-review invoices converge"],
      ["fill", "notify", "/spec notify requirements"],
      ["fill", "checkout", "/spec checkout tasks"],
      ["approve", "login", "/approve login requirements"],
      ["approve+ff", "checkout", "/approve checkout --through tasks"],
      ["approve+role", "login", "/approve login requirements --role product"],
      ["approve+role+ff", "checkout", "/approve checkout --through tasks --role product"],
      ["finished", "search", "/approve search execution"],
      ["finished+role", "search", "/approve search execution --role qa"],
      ["fix", "legacy", "/spec-doctor legacy"],
      ["implement", "orders", "/executeTask orders"],
      ["implement", "cart", "/executeTask cart"],
      ["re-review", "cart", DS + " impact cart --phase requirements"],
      ["verify", "cart", DS + " done cart 3 --run"],
      ["verify+suite", "search", DS + " finish search --run"],
      ["verify+cmd", "manual", DS + ' done manual 4 --cmd "<the command you ran>" --exit <its exit code>'],
      ["verify+plan", "held-nov", "/spec held-nov tasks"],
      ["verify+renumber", "pay", "/spec pay tasks"],
      ["verify+renumber", "held-shared", "/spec held-shared tasks"], // 1.44 GLEFT-3: +port's held anchor, its number shared
      ["verify+plan+renumber", "held-nov-shared", "/spec held-nov-shared tasks"],
      ["finish", "cart", "/spec-finish cart"],
      ["spike:implement", "cache-options", "/spec-spike cache-options"],
    ];
    const exactBad = EXACT.filter(([s, f, line]) => { const got = shapes.filter(([s2, f2]) => s2 === s && f2 === f); return !got.length || got.some(([, , c]) => c !== line); })
      .map(([s, f, line]) => [s, f, line, [...new Set(shapes.filter(([s2, f2]) => s2 === s && f2 === f).map(([, , c]) => c))]]);
    all("1.43 fix 2 (R2-GARDEN-02): the exact pins — one whole command line per step shape the fixtures reach (" + EXACT.length + " lines, every reached shape: " +
      [...steps].filter((s) => !EXACT.some(([x]) => x === s)).join(", ") + " left out) (got " + js(exactBad.slice(0, 4)) + ")", {
      every: () => [...steps].every((s) => EXACT.some(([x]) => x === s)),
      exact: () => !exactBad.length,
    });
  }

  // --- 1.43 fix 1 (R1-GARDEN-03): a property — no item's command and no line of the report holds `undefined`, `null` or `NaN` (a fact
  // the item reads that next_action never set), over every garden of this file -----------------------------------------------------
  {
    const holes = [];
    const hole = /\b(?:undefined|null|NaN)\b/;
    for (const [p, g] of seen) {
      for (const it of g.items) for (const c of [it.command].concat(it.commands || [])) if (c != null && hole.test(c)) holes.push([path.basename(p), it.code, c]);
      for (const l of S.gardenLines(g)) if (hole.test(l)) holes.push([path.basename(p), l.slice(0, 160)]);
    }
    all("1.43 fix 1: no garden item's command and no report line holds undefined / null / NaN — over every garden of this file (" + seen.length + ") (got " + js(holes.slice(0, 4)) + ")", {
      some: () => seen.length >= 30,
      none: () => !holes.length,
    });
  }

  // --- 1.44 (GLEFT-1): a property — every item command (any code) ending `done <f> <n> --run` names a task number whose every block in
  // the feature's tasks.md has a runnable _Verify:_ (taskMarkers drops a [slot]) — `done --run` would run something, never refuse "no
  // runnable _Verify:_"; over every garden of this file, so an item code added later is held too. Fails on 1.43.0 (the by-hand items).
  {
    const dead = [];
    let n = 0;
    for (const [p, g] of seen) {
      for (const it of g.items) for (const c of [it.command].concat(it.commands || [])) {
        const m = /\bdone (\S+) (\d+) --run$/.exec(c || "");
        if (!m) continue;
        n++;
        const file = ["tasks.md", "change.md"].map((f) => path.join(p, ".specs", m[1], f)).find((f) => fs.existsSync(f));
        const blocks = file ? S.taskBlocks(rd(file)).filter((b) => b.number === Number(m[2])) : [];
        if (!blocks.length || !blocks.every((b) => S.taskMarkers(b).verify.length)) dead.push([path.basename(p), it.code, m[1], m[2]]);
      }
    }
    all("1.44 (GLEFT-1): every garden item's `done <f> <n> --run` names a task with a runnable _Verify:_ — over every garden of this file (" + n + " such commands) (got " + js(dead.slice(0, 4)) + ")", {
      some: () => n >= 6, // not vacuous: 9 on 1.44.0 (verify, unverified and held items)
      runnable: () => !dead.length,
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
