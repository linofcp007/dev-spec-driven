"use strict";
// The exposed surface (1.62): what a feature opens to whoever reaches the server — its six surfaces and their answers (EN / PT / ES), its skips, clarify's nudge, doctor's warn and its stamp, the guidance.

const fs = require("fs");
const path = require("path");

exports.run = async ({ ok, all, remeasure, rpc, payload, S, root, tmp, approveBefore, handRoadmap }) => {
  const js = JSON.stringify;
  const E = require(path.join(root, "mcp", "lib", "engine", "index.js"));
  const call = (name, args) => rpc("tools/call", { name, arguments: args });
  const state = (text, lang = "en", o = {}) => E.exposedState(tmp, o.tracks || ["core"], o.kind || "feature", lang, { reqs: "# Requirements\n\n## US-1\n\n" + text + "\n", design: o.design || "" });
  const open = (text, lang, o) => { const s = state(text, lang, o); return s ? s.open.map((x) => x.kind).join("+") : null; };

  { // Each surface is named in EN / PT / ES; what only mentions one is not.
    const POS = [
      ["en", "login", "Users log in with email and password."], ["en", "login", "A visitor can sign up."], ["en", "login", "They can reset their password by e-mail."], ["en", "login", "Send a magic link."],
      ["pt", "login", "Os utilizadores podem iniciar sessão com email e palavra-passe."], ["pt", "login", "Recuperar a palavra-passe por email."],
      ["es", "login", "Los usuarios pueden iniciar sesión con correo y contraseña."], ["es", "login", "Restablecer la contraseña por correo."],
      ["en", "record", "Add an endpoint `GET /orders/:id` that returns the order."], ["en", "record", "WHEN the client calls GET /api/invoices/{invoiceId} THE SYSTEM SHALL return the invoice."],
      ["en", "record", "The route /reports/<int:report_id> shows one report."], ["en", "record", "Return the order by its id."], ["pt", "record", "O sistema devolve a fatura pelo id."], ["es", "record", "Devolver la factura por su id."],
      ["en", "admin", "Admin panel to manage customers."], ["en", "admin", "A back office for the support team."], ["pt", "admin", "Painel de administração para gerir clientes."], ["es", "admin", "Panel de administración para gestionar clientes."],
      ["en", "upload", "Users upload a profile picture."], ["en", "upload", "Customers attach their documents to the claim."], ["pt", "upload", "Os utilizadores enviam um ficheiro com a morada."], ["es", "upload", "El usuario puede subir un archivo."],
      ["en", "url", "Import a product image from a URL."], ["en", "url", "The owner enters the webhook URL of the shop."], ["pt", "url", "Importar a imagem a partir de um URL."], ["es", "url", "Importar la imagen desde una URL."],
      ["en", "login", "The client authenticates with a password."], ["en", "login", "The store clerk logs in with email and password."], ["pt", "login", "O utilizador entra com o email e a palavra-passe."], ["pt", "link", "O dono partilha um link do relatório."],
      ["en", "link", "The owner creates a shareable link to the report."], ["pt", "link", "O dono cria um link público do relatório."], ["es", "link", "El dueño crea un enlace compartido."],
    ];
    const NEG = [
      ["en", "After login the user sees the dashboard."], ["en", "The page requires a login."], ["en", "Show the last login date on the profile."], ["pt", "Depois do login o utilizador vê o painel."], ["es", "Después del login el usuario ve el panel."],
      ["en", "Show the upload speed in the network widget."], ["en", "The logging in the worker is structured."], ["en", "The user signs the contract in the office."], ["en", "The administrator role is described in the handbook."],
      ["en", "The link in the footer opens the help page."], ["en", "Read the rate from src/lib/tax.ts and round it."], ["en", "See https://example.org/docs/orders for the format."], ["en", "Export the monthly report as CSV."],
      ["en", "The orders are sorted by id."], ["en", "Show the sign-up numbers of the month."], ["en", "The job attaches the invoice PDF to the email."], ["en", "A CLI that renames files in a folder."], ["en", "Sort the table by name and by date."], ["en", "Group the sales by identity provider."],
    ];
    const posBad = POS.filter(([l, k, t]) => open(t, l) !== k).map(([l, k, t]) => [k, t, open(t, l)]);
    const negBad = NEG.filter(([l, t]) => js(state(t, l)) !== js({ open: [], answered: [], section: false })).map(([l, t]) => [t, state(t, l)]);
    all("1.62 exposed surface: a login, a record read by its id (a route with a parameter, in backticks too), an admin area, an upload, an address someone types and a shared link are each named in EN / PT / ES; a text that only mentions one is not (got " + js({ posBad, negBad }) + ")", {
      positives: () => !posBad.length, negatives: () => !negBad.length, everySurface: () => new Set(POS.map((x) => x[1])).size === 6,
      two: () => open("Users log in with a password and upload a photo.") === "login+upload",
      words: () => js(state("Users  Upload a photo.").open) === js([{ kind: "upload", word: "upload" }]),
    });
  }

  { // An answer closes ITS question alone; another surface's answer closes nothing.
    const YES = [["record", "GET /orders/:id. IF there is no session THEN answer 401."], ["record", "GET /orders/:id answers 401 Unauthorized without a token."], ["login", "Users log in with a password, through Clerk Auth."], ["login", "Users log in with Microsoft Entra ID."], 
      ["login", "Users log in with a password. IF five attempts fail THEN THE SYSTEM SHALL wait."], ["login", "Users log in with a password, with rate limiting."], ["login", "Users can log in with a passkey."], ["login", "Os utilizadores podem iniciar sessão. SE falharem cinco tentativas ENTÃO espera.", "pt"],
      ["record", "GET /orders/:id. IF another user asks for it THEN 404."], ["record", "GET /products/:id is public by design."], ["record", "GET /orders/:id answers only the owner."], ["record", "Só o dono lê GET /faturas/:id.", "pt"], ["record", "Solo el dueño lee GET /facturas/:id.", "es"],
      ["admin", "Admin panel for customers. IF a user who is not an admin opens any route THEN 403."], ["admin", "Users without MFA must not access the admin panel."], ["admin", "Painel de administração: um utilizador que não é admin não pode aceder.", "pt"],
      ["upload", "Users upload a photo, only PNG."], ["upload", "Users upload a file, up to 5 MB."], ["upload", "El usuario puede subir un archivo; tamaño máximo definido.", "es"],
      ["url", "Import an image from a URL; private addresses are refused."], ["url", "Import from a URL, from an allow-list."], ["url", "Importar a partir de um URL; a rede interna é recusada.", "pt"],
      ["link", "A shareable link that expires after 7 days."], ["link", "A public link the owner can revoke."], ["link", "Un enlace compartido que caduca.", "es"],
    ];
    const NO = [["record", "GET /orders/:id shows 401 items at most."], ["login", "Users log in with a password; the store clerk entra na loja."], ["record", "GET /orders/:id with rate limiting."], ["login", "Users log in with a password; only the owner sees the order."], ["upload", "Users upload a photo; IF another user asks for it THEN 404."], ["record", "GET /orders/:id. IF the order does not exist THEN 404."],
      ["record", "GET /orders/:id returns the user's orders."], ["admin", "Admin panel to manage customers, 5 MB of data."]];
    const yesBad = YES.filter(([k, t, l]) => { const s = state(t, l); return s.open.some((o) => o.kind === k) || !s.answered.includes(k); }).map(([k, t, l]) => [k, t, state(t, l)]);
    const noBad = NO.filter(([k, t]) => !state(t).open.some((o) => o.kind === k)).map(([k, t]) => [k, t, state(t)]);
    const t = "Users log in with a password and upload a photo.";
    const sec = (d, l) => state(t, l, { design: "# Design\n\n" + d });
    all("1.62 exposed surface: each surface is closed by its own answer (attempts / another user, 403, public by design / types and size / internal addresses / expiry), never by another's, nor by a bare 404 of a missing record; a written Exposed surface section of the design closes them all (got " + js({ yesBad, noBad }) + ")", {
      yes: () => !yesBad.length, no: () => !noBad.length,
      section: () => js(sec("## Exposed surface\n\nNone: an internal tool on one machine, no route is served.\n")) === js({ open: [], answered: ["login", "upload"], section: true }),
      sectionPt: () => sec("## Superfície exposta\n\nNenhuma: ferramenta interna, sem rotas.\n", "pt").section === true,
      emptySection: () => sec("## Exposed surface\n\n## Overview\nx\n").open.length === 2,
      designNames: () => open("The buyer sees the order.", "en", { design: "# Design\n\n## Overview\nThe route `GET /orders/:id` reads it.\n" }) === "record", // a route often appears in the design first
      designAnswers: () => sec("## Overview\nLocked after 5 attempts; images only, 5 MB.\n").open.length === 0,
    });
  }

  { // Never asked of a bugfix, a spike or a change, nor with +sec; what is out of scope opens nothing; linear in the text.
    const t = "Users upload a photo.";
    const huge = "Users open /a/b/c and log - - - - in from the the the a page. ".repeat(6000);
    const timed = (x) => { const t0 = Date.now(); state(x); return Date.now() - t0; };
    const m = remeasure(() => ({ one: timed(huge), four: timed(huge.repeat(4)) }), (x) => x.four < 8 * Math.max(x.one, 40) + 500);
    all("1.62 exposed surface: never asked of a bugfix, a spike or a change, nor with +sec (which owns the question); +tdd / +saas / +api features are asked; an Out of Scope section opens nothing; four times the text costs about four times (got " + js(m) + ")", {
      kinds: () => ["bugfix", "spike", "change"].every((k) => state(t, "en", { kind: k }) === null), sec: () => state(t, "en", { tracks: ["core", "sec"] }) === null,
      others: () => ["tdd", "saas", "api"].every((x) => open(t, "en", { tracks: ["core", x] }) === "upload"),
      outOfScope: () => open("Place an order.\n\n## Out of Scope\n- Users upload a photo.\n\n## Notes\nnone") === "", linear: () => m.four < 8 * Math.max(m.one, 40) + 500,
    });
  }

  const REQ = (crit, extra = "") => "# Feature: Orders\n\n## Summary\nOrders for buyers.\n\n## User Stories\n### US-1 (P1): Order\nAs a buyer I want my order.\n**Independent Test:** read one.\n\n" +
    "#### Acceptance Criteria (EARS)\n1. **US-1.AC-1** — " + crit + "\n2. **US-1.AC-2** — IF the order is unknown THEN THE SYSTEM SHALL say so.\n" + extra + "\n" +
    "## Success Criteria\n- **SC-001** — 95% read in under 1 s.\n\n## Edge Cases & Error Handling\n- **EC-1** — WHEN the order is empty THE SYSTEM SHALL say so.\n\n## Non-Functional Requirements\n- **NFR-1** — p95 < 1 s.\n\n## Out of Scope\n- Refunds.\n";
  const GET = "WHEN the buyer calls `GET /orders/:id` THE SYSTEM SHALL return the order.";
  const OTHER = "3. **US-1.AC-3** — IF another user asks for the order THEN THE SYSTEM SHALL answer 404.\n";
  const wr = (f, n, t) => fs.writeFileSync(path.join(f.dir, n), t);

  { // spec_clarify: ONE question naming each open surface, its stable code last; MCP the same; answered → none; PT / ES in their language;
    // a pristine scaffold of any track in any language never fires it.
    const p = path.join(tmp, "xs-clarify");
    S.initProject(p, ["core"], "en"); handRoadmap(p);
    const f = S.createFeature(p, "Orders", ["core"]);
    wr(f, "requirements.md", REQ(GET));
    const asked = S.clarify(p, f.slug), mcp = payload(await call("spec_clarify", { projectDir: p, name: f.slug }));
    wr(f, "requirements.md", REQ(GET, OTHER));
    const answered = S.clarify(p, f.slug);
    wr(f, "requirements.md", REQ("WHEN the buyer enters a coupon at checkout and uploads a photo THE SYSTEM SHALL publish an OrderPlaced event to the queue."));
    const three = S.clarify(p, f.slug).nudges;
    const local = (lang, name, crit) => { const g = S.createFeature(p, name, ["core"], "", undefined, lang); wr(g, "requirements.md", REQ(crit)); return S.clarify(p, g.slug); };
    const pt = local("pt", "Faturas", "QUANDO o cliente pede `GET /faturas/:id` O SISTEMA DEVE devolver a fatura."), es = local("es", "Facturas", "CUANDO el cliente pide `GET /facturas/:id` EL SISTEMA DEBE devolver la factura.");
    const fired = [];
    for (const lang of ["en", "pt", "es", "pt-BR"]) {
      for (const tr of [["core"], ["core", "tdd"], ["core", "saas"], ["core", "ai"], ["core", "privacy"], ["core", "dist"], ["core", "api"], ["core", "ui"], ["core", "obs"], ["core", "data"], ["core", "tdd", "saas", "ai", "privacy", "dist", "api", "ui", "obs", "data"]]) {
        const g = S.createFeature(p, "Pristine xs " + lang + " " + tr.join(" "), tr, "", undefined, lang);
        const n = g.ok ? (S.clarify(p, g.slug).nudges || []).filter((x) => x.code === "exposed-surface-unstated") : ["create failed"];
        if (n.length) fired.push([lang, tr.join("+"), n]);
      }
    }
    const q = (r) => (r.questions || []).find((x) => /exposed-surface\.md/.test(x)) || "";
    all("1.62 exposed surface: spec_clarify asks ONE question with the open surfaces (nudges exposed-surface-unstated {signals, surfaces}, last) — MCP too; a criterion about another user answers it; PT / ES ask in their language; no pristine scaffold fires it (got " + js({ asked: asked.nudges, answered: answered.nudges, three, fired, q: q(asked) }) + ")", {
      asked: () => js(asked.nudges) === js([{ code: "exposed-surface-unstated", signals: ["/orders/:id"], surfaces: ["record"] }]),
      question: () => /^The spec opens something to whoever can reach the server/.test(q(asked)) && /a record read by its id \('\/orders\/:id'\): what does another signed-in user get/.test(q(asked)) && /Write each answer as a criterion/.test(q(asked)) && !/\?\./.test(q(asked)),
      mcp: () => js(mcp.nudges) === js(asked.nudges) && mcp.questions.includes(q(asked)), answered: () => answered.nudges === undefined && !q(answered),
      last: () => js((three || []).map((x) => x.code)) === js(["consistency-unstated", "critical-flow-unstated", "exposed-surface-unstated"]),
      pt: () => /^A spec abre algo a quem chegue ao servidor/.test(q(pt)) && /um registo lido pelo id/.test(q(pt)), es: () => /^La spec abre algo a quien llegue al servidor/.test(q(es)) && /un registro leído por su id/.test(q(es)), pristine: () => !fired.length,
    });
  }

  { // spec_doctor's exposed-surface: a WARN on a designed feature, never a gate; the design approval stamps `exposed: true`; a design
    // approved before 1.62 passes with a note, and spec_upgrade never makes it a to-do.
    const p = path.join(tmp, "xs-doctor");
    S.initProject(p, ["core"], "en"); handRoadmap(p);
    const DESIGN = (extra = "") => "# Design: Orders\n\n## Overview\nOne route reads an order.\n\n## Architecture\n```mermaid\ngraph TD\n  A[Route] --> C[Orders]\n```\n\n## Reuse & Integration\n- Reuse the order service (src/orders.js).\n\n" +
      "## Alternatives & Trade-offs\n- A: read in the route\n- B: read in the service\n\n## Data Models\nOrder {id, total}.\n\n" + extra + "## Risks\n- A slow query — low — an index.\n\n## Constitution Check\n- [x] Small functions — complies.\n";
    const f = S.createFeature(p, "Orders", ["core"]);
    const chk = (d) => (d.checks || []).find((c) => c.id === "exposed-surface") || null;
    const view = (d) => { const c = chk(d); return c ? c.status + ": " + c.detail : "-"; };
    wr(f, "requirements.md", REQ(GET) + "\n## Notes\n> **TODO**\n"); // the requirements are still the current phase: design.md is a later one's template
    const early = S.specDoctor(p, f.slug);
    wr(f, "requirements.md", REQ(GET));
    approveBefore(p, f.slug, "design");
    wr(f, "design.md", DESIGN());
    const warned = S.specDoctor(p, f.slug), mcp = payload(await call("spec_doctor", { projectDir: p, name: f.slug }));
    const ap = S.approvePhase(p, f.slug, "design", "t");
    const file = path.join(f.dir, ".state.json"), st = JSON.parse(fs.readFileSync(file, "utf8"));
    const after = S.specDoctor(p, f.slug);
    const old = JSON.parse(js(st)); delete old.approvals.design.exposed;
    fs.writeFileSync(file, JSON.stringify(old, null, 2));
    const legacy = S.specDoctor(p, f.slug);
    fs.writeFileSync(file, JSON.stringify(st, null, 2));
    wr(f, "design.md", DESIGN("## Exposed surface\nNone: one internal tool calls it over a private socket.\n\n"));
    const section = S.specDoctor(p, f.slug);
    wr(f, "design.md", DESIGN()); wr(f, "requirements.md", REQ(GET, OTHER));
    const answered = S.specDoctor(p, f.slug);
    // a feature whose doctor warns on nothing else (steering written, tasks covering the criteria, every phase approved)
    const pu = path.join(tmp, "xs-upgrade");
    S.initProject(pu, ["core"], "en"); handRoadmap(pu);
    for (const s of fs.readdirSync(path.join(pu, ".specs", "steering"))) fs.writeFileSync(path.join(pu, ".specs", "steering", s), "# " + s + "\n\nWhat this project holds to, written by the team.\n");
    const u = S.createFeature(pu, { name: "Orders", tracks: ["core"], summary: "x" });
    wr(u, "classification.md", "# Classification: Orders\n\nTrack core: one route of the shop.\n");
    wr(u, "requirements.md", REQ(GET).replace(/## Edge Cases[\s\S]*?## Out of Scope/, "## Out of Scope")); wr(u, "design.md", DESIGN());
    wr(u, "tasks.md", "# Tasks: Orders\n\n- [ ] 1. [US1] Build the route\n  - _Requirements: US-1.AC-1, US-1.AC-2_\n  - _Implements: src/orders.js_\n  - _Verify: npm test_\n");
    for (const x of ["quickstart.md", "checklist.md"]) wr(u, x, "# " + x + "\n\n1. Read an order: it loads in under 1 s (SC-001).\n");
    const uAp = ["classification", "requirements", "design", "tasks"].map((ph) => { const a = S.approvePhase(pu, u.slug, ph, "t"); return a.ok ? true : [ph, a.failing, a.error]; });
    const upNow = S.specUpgrade(pu).features[0];
    const probes = Object.values(E.GATES).filter((g) => g.probes).flatMap((g) => [g.probes({ kind: "feature", testsTdd: true, testsAi: true })]).flat();
    all("1.62 exposed-surface: a design whose spec reads a record by its id and never says what another user gets warns — never a gate; the approval stamps exposed: true (approval + record); one approved before 1.62 passes with a note; a criterion or the design's own section passes it (got " +
      js({ early: view(early), warned: view(warned), ap: [ap.ok, ap.forced, ap.failing], legacy: view(legacy), section: view(section), answered: view(answered), up: [uAp, upNow.attention, upNow.doctor.warnings] }) + ")", {
      early: () => view(early) === "-", warned: () => /^warn: the spec opens something to whoever can reach the server and does not say what the wrong caller gets — a record read by its id \('\/orders\/:id'\)/.test(view(warned)),
      mcp: () => js(chk(mcp)) === js(chk(warned)), neverAGate: () => ap.ok === true && !ap.forced && !probes.includes("exposed-surface") && E.CHECK_PHASE["exposed-surface"] === 2,
      stamped: () => st.approvals.design.exposed === true && st.approvalHistory[st.approvalHistory.length - 1].exposed === true && st.approvals.requirements.exposed === undefined,
      stillWarns: () => /^warn: /.test(view(after)), legacy: () => /^pass: design approved before 1\.62 — asked only from its next approval/.test(view(legacy)),
      notATodo: () => uAp.every((x) => x === true) && js(upNow.doctor.warnings) === js(["exposed-surface"]) && !upNow.attention.includes("warnings"),
      section: () => view(section) === "pass: exposed surface — answered in the design's own section", answered: () => view(answered) === "pass: exposed surface (a record read by its id) — the spec says what the wrong caller gets",
    });
  }

  { // The guidance: the reference names every surface with a pattern and a test, and the flows point at it.
    const rd = (...a) => fs.readFileSync(path.join(root, ...a), "utf8").replace(/\r\n/g, "\n");
    const refs = ["skills", "dev-spec-driven", "references"];
    const ref = rd(...refs, "exposed-surface.md").replace(/\s+/g, " ");
    all("1.62 exposed surface — the guidance: references/exposed-surface.md holds each surface's question, its pattern and its test, the two-user test and what the first scan of a new host asks for; index.md, SKILL.md, /clarify --grill, the critic, test-patterns.md, the bugfix flow and the security track point at it", {
      surfaces: () => ["A login", "A record read by its id", "An admin area", "An upload", "An address someone types", "A shared link"].every((h) => ref.includes("## " + h)),
      patterns: () => ["user_id = $2", "404", "allow-list of fields", "169.254.169.254", "server makes up the name", "same answer", "the record is unchanged"].every((w) => ref.includes(w)),
      index: () => /`references\/exposed-surface\.md`/.test(rd(...refs, "index.md")), skill: () => /`references\/exposed-surface\.md`/.test(rd("skills", "dev-spec-driven", "SKILL.md")),
      grill: () => /exposed-surface\.md/.test(rd("commands", "clarify.md")), critic: () => /Exposed surface/.test(rd("agents", "spec-critic.md")),
      testPatterns: () => /exposed-surface\.md/.test(rd(...refs, "test-patterns.md")), tooling: () => /`exposed-surface` \(1\.62/.test(rd(...refs, "tooling-reference.md")) && /exposed-surface-unstated/.test(rd(...refs, "tooling-reference.md")),
      bugfix: () => /attack/i.test(rd("commands", "spec-bugfix.md")) && /## A security bug/.test(rd(...refs, "bugfix.md")), track: () => /exposed-surface\.md/.test(rd(...refs, "security-track.md")),
      noPrCi: () => !/pull request|\bPRs?\b|\bCI\b/.test(ref),
    });
  }
};
