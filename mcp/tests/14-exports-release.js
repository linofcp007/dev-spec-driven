"use strict";
// Exports — the client's release report (spec_export {format: "release"}, engine/release.js, 1.64).

const fs = require("fs");
const path = require("path");

exports.run = async ({ ok, skip, all, rpc, payload, S, tmp, shipFeature }) => {
  const js = JSON.stringify;
  const p = path.join(tmp, "loja");
  S.initProject(p, ["core"], "en");
  const make = (name, at) => { const f = S.createFeature(p, name, ["core"], "x", undefined, "en"); if (at) shipFeature(p, f.slug, at); return f.slug; };
  const old = make("Catalogue", "2026-05-02T10:00:00.000Z"), card = make("Pay by card", "2026-06-10T10:00:00.000Z"), db = make("New database", "2026-06-11T10:00:00.000Z"), open = make("Gift cards");
  const at = (v, f) => path.join(p, ".specs", "exports", "releases", v, f);
  const rel = (o) => S.releaseReport(p, o || {});
  const codes = (r) => (r.problems || []).map((x) => x.code);
  const names = (list) => (list || []).map((f) => f.feature);
  const notes = (v, day, body) => `# Ana's shop ${v} — ${day}\n\n${body}\n`;

  { // the draft, then what keeps it from being a report
    const list = rel(), dry = rel({ version: "1.0.0", since: "2026-06-01" });
    const nothing = !fs.existsSync(at("1.0.0", "notes.md"));
    const draft = rel({ version: "v1.0.0", since: "2026-06-01", write: true });
    const text = fs.readFileSync(at("1.0.0", "notes.md"), "utf8");
    const again = rel({ version: "1.0.0", write: true });
    all("1.64 release: the draft holds what shipped from --since on, a TODO each, and writes no report while one is left (got " + js([names(draft.facts), codes(again)]) + ")", {
      list: () => list.ok && list.stage === "list" && list.versions.length === 0 && js(names(list.untold)) === js([old, card, db]),
      dry: () => dry.ok && dry.stage === "draft" && dry.wrote === false && nothing,
      draft: () => draft.ok && draft.wrote === true && draft.version === "1.0.0" && js(names(draft.facts)) === js([card, db]) && draft.since === "2026-06-01",
      text: () => /^# loja 1\.0\.0 — \d{4}-\d{2}-\d{2}\n\n_Since: 2026-06-01_\n/.test(text) && text.includes(`_Feature: ${card}_`) && !text.includes(old),
      ignored: () => fs.readFileSync(path.join(p, ".specs", "exports", "releases", ".gitignore"), "utf8") === "*/report.html\n*/demo*\n",
      again: () => again.ok === false && again.stage === "fill" && codes(again).includes("summary") && codes(again).filter((c) => c === "todo").length === 2 && !fs.existsSync(at("1.0.0", "report.html")),
    });
  }

  { // each reason a client would be told something untrue or unfinished
    const body = `_Since: 2026-06-01_\n\nYou can take cards.\n\n## New\n\n- **Pay by card** — The buyer picks a card\n  and gets the receipt. _Feature: ${card}_\n\n## Internal only\n\n- ${db} — nothing to notice\n`;
    const put = (b, day) => { fs.writeFileSync(at("1.0.0", "notes.md"), notes("1.0.0", day || "2026-06-20", b)); return rel({ version: "1.0.0" }); };
    const good = put(body);
    const cases = {
      missing: () => js(codes(put(body.replace(`- ${db} — nothing to notice`, "")))) === js(["missing"]),
      notShipped: () => js(codes(put(body + `- ${open}\n`))) === js(["not-shipped"]),
      unknownFeature: () => js(codes(put(body + "- constructor\n"))) === js(["not-shipped"]),
      section: () => js(codes(put(body.replace("## New", "## Nice things")))).includes("section"),
      day: () => js(codes(put(body.replace("2026-06-01", "2026-02-30")))) .includes("day"),
      title: () => { fs.writeFileSync(at("1.0.0", "notes.md"), "# No date\n\ntext\n"); return js(codes(rel({ version: "1.0.0" }))) === js(["title"]) && rel().unreadable[0] === "1.0.0"; },
      jargon: () => { const r = put(body.replace("You can take cards.", "Closes US-1.AC-2 for you.")); return r.ok && r.stage === "ready" && r.warnings.some((w) => w.code === "jargon"); },
      later: () => { const r = put(body.replace(`- ${db} — nothing to notice`, ""), "2026-06-10"); return r.ok && r.warnings.some((w) => w.code === "later" && w.text.includes(db)); },
      comment: () => js(codes(put(body.replace("- **Pay by card**", "<!-- - **Hidden** — x -->\n- **Pay by card**")))) === "[]",
      languages: () => js(codes(put(body.replace("## New", "## Novidades").replace("## Internal only", "## Só interno")))) === "[]",
    };
    all("1.64 release: a shipped feature left out, one that has not shipped, an unknown section, an impossible day and a title without its date each refuse the report; jargon and a later feature only warn; a comment is no line; headings in any of the languages (got " + js(codes(good)) + ")", { good: () => good.ok && good.stage === "ready", ...cases });
    put(body);
  }

  { // the report, and the next version's "since the last report"
    const w = rel({ version: "1.0.0", write: true });
    const html = fs.readFileSync(at("1.0.0", "report.html"), "utf8"), stamped = fs.readFileSync(at("1.0.0", "notes.md"), "utf8");
    const pdf = make("Invoices <b>", "2026-07-05T10:00:00.000Z");
    const list = rel(), d = rel({ version: "1.1.0", write: true });
    fs.writeFileSync(at("1.1.0", "notes.md"), notes("1.1.0", "2026-07-10", `_Since: 2026-06-20_\n\nInvoices by themselves.\n\n## New\n\n- **Invoices <script>x</script>** — [Each](javascript:alert(1)) sale. _Feature: ${pdf}_\n\n## Fixed\n\n- **Address** — It no longer vanishes.\n`));
    const two = rel({ version: "1.1.0", write: true }), page = fs.readFileSync(at("1.1.0", "report.html"), "utf8");
    const first = rel({ version: "1.0.0", write: true });
    all("1.64 release: report.html — offline, escaped, three views; the first report stamps _Reported:_ and the next one's \"since the last report\" starts after it (got " + js([w.counts, two.counts, two.lastReported || null]) + ")", {
      wrote: () => w.ok && w.stage === "written" && w.wrote === true && /\n_Since: 2026-06-01_\n_Reported: \d{4}-\d{2}-\d{2} \(1\)_\n/.test(stamped),
      offline: () => /default-src 'none'/.test(html) && !/(?:src|href)="https?:/.test(html) && (html.match(/role="tabpanel"/g) || []).length === 3,
      before: () => /Catalogue/.test(html) && !/New database/.test(html), // already there before; the internal one is told to nobody
      next: () => js(names(list.untold)) === js([pdf]) && js(names(d.facts)) === js([pdf]) && d.since === "2026-06-01", // the one day the user gave
      counts: () => js(two.counts.version) === js({ new: 1, improved: 0, fixed: 1 }) && js(two.counts.last) === js(two.counts.version) && js(two.counts.all) === js({ new: 2, improved: 0, fixed: 1 }),
      escaped: () => !page.includes("<script>x") && page.includes("&lt;script&gt;x") && !/href="javascript:/i.test(page),
      stable: () => first.ok && js(first.counts.all) === js(w.counts.all) && (fs.readFileSync(at("1.0.0", "notes.md"), "utf8").match(/_Reported:/g) || []).length === 1,
    });
  }

  { // review: nothing that shipped falls between two versions, and no report tells another version's unfinished notes
    const q = path.join(tmp, "loja-2");
    S.initProject(q, ["core"], "en");
    const st = (slug, f) => { const x = path.join(q, ".specs", slug, ".state.json"), j = JSON.parse(fs.readFileSync(x, "utf8")); f(j); fs.writeFileSync(x, js(j)); };
    const mk = (name, day) => { const f = S.createFeature(q, name, ["core"], "x", undefined, "en"); if (day) shipFeature(q, f.slug, `2026-01-${day}T10:00:00.000Z`); return f.slug; };
    const file = (v) => path.join(q, ".specs", "exports", "releases", v, "notes.md");
    const put = (v, day, items, more) => { fs.mkdirSync(path.dirname(file(v)), { recursive: true }); fs.writeFileSync(file(v), `# Shop ${v} — 2026-01-${day}\n\n${more || ""}It works.\n\n## New\n\n${items.map((f) => `- **${f}** — Works now. _Feature: ${f}_`).join("\n")}\n`); };
    const go = (o) => S.releaseReport(q, o || {}), write = (v) => go({ version: v, write: true });
    const change = (slug, opened, done) => st(slug, (j) => { j.changes = [{ at: `2026-01-${opened}T18:00:00.000Z`, phase: "requirements", added: ["US-1.AC-2"], modified: [], removed: [], reopened: [1] }]; if (done) j.finished = { at: `2026-01-${done}T10:00:00.000Z`, firstAt: j.finished ? j.finished.firstAt || j.finished.at : j.approvals.execution.at, files: {} }; });
    const a = mk("Cards", "02"), b = mk("Invoices", "08"), soon = mk("Coupons");
    put("1.0.0", "03", [a]);
    const one = write("1.0.0");
    change(a, "05"); // opened before 1.1.0, delivered after it
    put("1.1.0", "10", [b, a]);
    const open = go({ version: "1.1.0" });
    put("1.1.0", "10", [b]);
    const two = write("1.1.0");
    change(a, "05", "15");
    const crossed = names(go().untold), told = (section) => { put("1.2.0", "16", []); fs.appendFileSync(file("1.2.0"), `\n## ${section}\n\n- **More cards** — Works now. _Feature: ${a}_\n`); return names(go().untold); };
    all("1.64 release (review): a change opened before a version and delivered after it is still to be told — until a later version tells it (got " + js([crossed, codes(one), codes(two), told("Improved"), told("Internal only")]) + ")", {
      open: () => open.stage === "ready" && js(open.warnings.map((w) => w.code)) === js(["unfinished"]), written: () => one.stage === "written" && two.stage === "written",
      crossed: () => js(crossed) === js([a]), told: () => js(told("Improved")) === "[]" && js(told("Internal only")) === js([]),
    });

    put("1.2.0", "16", [a]);
    write("1.2.0");
    const late = mk("Refunds", "12"); // recorded after the versions that follow it
    put("1.3.0", "20", [], "");
    const missed = go({ version: "1.3.0" });
    put("1.3.0", "20", [late], "_Since: 2026-01-18_\n\n");
    const mark = (m) => { put("1.3.0", "20", [late]); fs.appendFileSync(file("1.3.0"), `- **Coupons** — Buy one. ${m}\n`); return codes(go({ version: "1.3.0" })); };
    const marks = [`_Feature: ${soon}`, `*Feature: ${soon}*`, `Feature: ${soon}`].map(mark), read = [`_Features: ${soon}_`, `__Feature: ${soon}__`, "_Feature: `" + soon + "`_"].map(mark);
    all("1.64 release (review): what shipped and no version tells is asked for however old it is; a feature's mark the client would read refuses the report (got " + js([codes(missed), marks, read]) + ")", {
      missed: () => codes(missed).includes("missing") && js(names(missed.facts)) === js([late]),
      marks: () => marks.every((c) => js(c) === js(["marker"])), read: () => read.every((c) => js(c) === js(["not-shipped"])),
      plain: () => js(mark("One more feature: discounts for all.")) === "[]",
    });

    put("1.3.0", "20", [late]);
    const own = (v) => { const r = go({ version: v }); return [r.lastReported && r.lastReported.version, r.counts.last.new, r.counts.all.new]; };
    const threeOnce = write("1.3.0");
    fs.writeFileSync(file("1.1.0"), fs.readFileSync(file("1.1.0"), "utf8").replace(/_Reported:.*\n/, ""));
    fs.writeFileSync(file("1.2.0"), fs.readFileSync(file("1.2.0"), "utf8").replace(/_Reported:.*\n/, ""));
    const before = own("1.3.0");
    write("1.1.0"); // told on its own, after 1.3.0 was
    const after = own("1.3.0");
    fs.writeFileSync(file("1.2.0"), fs.readFileSync(file("1.2.0"), "utf8").replace("Works now.", "TODO: what is better."));
    const held = write("1.3.0");
    all("1.64 release (review): a report written again says the same after an older version is reported late; an earlier version still holding a TODO refuses it (got " + js([before, after, codes(held)]) + ")", {
      same: () => threeOnce.stage === "written" && js(before) === js(["1.0.0", 3, 4]) && js(after) === js(before),
      held: () => held.ok === false && js(codes(held)) === js(["earlier"]) && held.problems[0].version === "1.2.0" && /release 1\.2\.0/.test(held.problems[0].text),
    });

    const r = path.join(tmp, "loja-3");
    S.initProject(r, ["core"], "en");
    const order = ["1.0.0-hotfix", "1.10", "1.0.0", "1.9", "1.0.0-rc.2", "1.0.0-rc.10", "spring-2", "1.0.0.1", "spring-10"];
    for (const v of order) { fs.mkdirSync(path.join(r, ".specs", "exports", "releases", v), { recursive: true }); fs.writeFileSync(path.join(r, ".specs", "exports", "releases", v, "notes.md"), `# Shop ${v} — 2026-01-03\n\nX.\n`); }
    const f0 = S.createFeature(r, "Old", ["core"], "x", undefined, "en");
    shipFeature(r, f0.slug, "2026-01-02T10:00:00.000Z");
    const again = S.releaseReport(r, { version: "1.9", since: "all" });
    fs.writeFileSync(path.join(r, ".specs", "exports", "releases", "spring-10", "notes.md"), "# Shop spring-10 — 2026-02-03\n\n_Since: 2026-02-01_\n\nX.\n");
    const skipped = S.releaseReport(r, { version: "spring-10" });
    all("1.64 release (review): versions of one day in the order people read them; a --since that changes nothing, and one that leaves something out, are said (got " + js(S.releaseReport(r, {}).versions.map((v) => v.version)) + ")", {
      order: () => js(S.releaseReport(r, {}).versions.map((v) => v.version)) === js(["1.0.0-rc.2", "1.0.0-rc.10", "1.0.0", "1.0.0-hotfix", "1.0.0.1", "1.9", "1.10", "spring-2", "spring-10"]),
      since: () => again.warnings.some((w) => w.code === "since"), skipped: () => skipped.warnings.some((w) => w.code === "skipped" && w.text.includes(f0.slug)),
    });
  }

  { // the verdict pass: a version with nothing for the client, a change told too early, notes begun as a copy
    const q = path.join(tmp, "loja-4");
    S.initProject(q, ["core"], "es");
    const file = (v) => path.join(q, ".specs", "exports", "releases", v, "notes.md");
    const mk = (name, day) => { const f = S.createFeature(q, name, ["core"], "x", undefined, "es"); if (day) shipFeature(q, f.slug, `2026-01-${day}T10:00:00.000Z`); return f.slug; };
    const put = (v, day, body, head) => { fs.mkdirSync(path.dirname(file(v)), { recursive: true }); fs.writeFileSync(file(v), `# Shop ${v} — 2026-01-${day}\n\n${head || "Funciona."}\n\n${body}\n`); };
    const line = (f, text) => `- **${text || f}** — Ya funciona. _Feature: ${f}_\n`, go = (o) => S.releaseReport(q, o || {}), write = (v) => go({ version: v, write: true });
    const change = (slug, opened, done) => { const x = path.join(q, ".specs", slug, ".state.json"), j = JSON.parse(fs.readFileSync(x, "utf8")); j.changes = [{ at: `2026-01-${opened}T18:00:00.000Z`, phase: "requirements", added: ["US-1.AC-2"], modified: [], removed: [], reopened: [1] }]; j.finished = { at: `2026-01-${done}T10:00:00.000Z`, firstAt: j.approvals.execution.at, files: {} }; fs.writeFileSync(x, js(j)); };
    const a = mk("Cards", "02"), inner = mk("Refactor", "04"), b = mk("Search", "08");
    put("1.0.0", "03", "## New\n\n" + line(a));
    write("1.0.0");
    put("1.0.1", "05", "## Internal only\n\n- " + inner, "TODO: resumen.");
    const alone = go({ version: "1.0.1" });
    put("1.1.0", "10", "## New\n\n" + line(b) + "\n## Improved\n\n" + line(a), "Ahora TODO el equipo puede buscar.");
    const next = write("1.1.0"), html = fs.readFileSync(path.join(path.dirname(file("1.1.0")), "report.html"), "utf8");
    change(a, "09", "15"); // open while 1.1.0 named it, delivered after
    const listed = go(), c = mk("Coupons", "18");
    fs.mkdirSync(path.dirname(file("1.2.0")), { recursive: true });
    fs.writeFileSync(file("1.2.0"), fs.readFileSync(file("1.1.0"), "utf8").replace("# Shop 1.1.0 — 2026-01-10", "# Shop 1.2.0 — 2026-01-20").replace(line(b), "- **Nueva feature: exports** — Descarga tus pedidos.\n").replace(/\n## Improved[\s\S]*/, "\n"));
    const copied = write("1.2.0");
    fs.appendFileSync(file("1.2.0"), line(c));
    fs.writeFileSync(file("1.2.0"), fs.readFileSync(file("1.2.0"), "utf8").replace("\n\nAhora", "\n\n_Reported: by our own team_\n\nAhora")); // words of the summary
    const told = write("1.2.0"), marks = fs.readFileSync(file("1.2.0"), "utf8").match(/_Reported: [2b].*/g), after = go();
    all("1.64 release (review): a version with nothing for the client holds the next one back no more, nor is it on its page; a change delivered after the version that named it is asked about; notes begun as a copy were told to nobody (got " + js([codes(alone), next.stage, codes(next), listed.warnings, codes(copied), told.stage, marks, after.warnings]) + ")", {
      alone: () => codes(alone).includes("empty"), next: () => next.stage === "written" && next.counts.all.new === 2 && !html.includes("1.0.1") && !html.includes("TODO:") && html.includes("TODO el equipo"),
      early: () => js(listed.untold) === "[]" && listed.warnings.length === 1 && listed.warnings[0].code === "early" && listed.warnings[0].text.includes("1.1.0"),
      copied: () => copied.ok === false && js(codes(copied)) === js(["missing"]) && copied.warnings.some((w) => w.code === "twice" && w.text.includes("1.1.0")) && copied.warnings.some((w) => w.code === "early"),
      told: () => told.stage === "written" && told.lastReported.version === "1.1.0" && js(marks) === js([`_Reported: ${told.reported} (3)_`, "_Reported: by our own team_"]), once: () => after.warnings === undefined,
    });
  }

  { // the demo beside the notes goes inside the report; a hand-written report is never replaced
    const dir = path.dirname(at("1.1.0", "notes.md"));
    fs.writeFileSync(path.join(dir, "demo.mp4"), "video");
    fs.writeFileSync(path.join(dir, "demo.json"), js({ video: "demo.mp4", steps: [{ say: "Pick <a>", at: 2.5 }, { say: 7, at: 1 }, { say: "No time" }] }));
    rel({ version: "1.1.0", write: true });
    const withVideo = fs.readFileSync(at("1.1.0", "report.html"), "utf8");
    fs.writeFileSync(path.join(dir, "demo.json"), js({ video: "../../../secret.mp4", steps: [] }));
    rel({ version: "1.1.0", write: true });
    const stray = fs.readFileSync(at("1.1.0", "report.html"), "utf8");
    fs.writeFileSync(at("1.1.0", "report.html"), "<p>mine</p>");
    const mine = rel({ version: "1.1.0", write: true });
    all("1.64 release: the demo's video is inside the page with one button per caption (a manifest naming another file is ignored); a hand-written report.html stays (got " + js(mine.error || null) + ")", {
      inside: () => withVideo.includes("data:video/mp4;base64," + Buffer.from("video").toString("base64")) && (withVideo.match(/data-at="/g) || []).length === 1 && withVideo.includes('data-at="2.5">Pick &lt;a&gt;'),
      ignored: () => !/<video/.test(stray) && !/secret/.test(stray),
      kept: () => mine.ok === false && fs.readFileSync(at("1.1.0", "report.html"), "utf8") === "<p>mine</p>",
    });
  }

  { // names, days, a linked folder, a project without .specs/
    const bad = ["..", "../x", "a/b", "con", "nul.txt", "1.", " ", "x".repeat(61)].map((v) => [v, rel({ version: v })]);
    const q = path.join(tmp, "linked-release");
    S.initProject(q, ["core"], "en");
    const outside = path.join(tmp, "outside-release");
    fs.mkdirSync(outside, { recursive: true });
    fs.mkdirSync(path.join(q, ".specs", "exports"), { recursive: true });
    let linked = null;
    try { fs.symlinkSync(outside, path.join(q, ".specs", "exports", "releases"), "junction"); linked = S.releaseReport(q, { version: "1.0.0", write: true }); } catch { /* no links here */ }
    all("1.64 release: a version is a plain folder name, a day a real one; no .specs/, no report (got " + js(bad.map(([v, r]) => [v, r.ok, r.stage])) + ")", {
      names: () => bad.every(([v, r]) => (v.trim() ? r.ok === false : r.stage === "list")) && !fs.existsSync(path.join(p, ".specs", "exports", "x")),
      since: () => rel({ version: "9.0.0", since: "yesterday" }).ok === false && rel({ version: "9.0.0", since: "2026-02-30" }).ok === false && rel({ version: "9.0.0", since: "all" }).since === null,
      none: () => S.releaseReport(path.join(tmp, "nowhere-release"), {}).ok === false,
    });
    if (linked) ok(linked.ok === false && fs.readdirSync(outside).length === 0, "1.64 release: nothing is written through a linked releases/ folder (got " + js(linked.error || null) + ")");
    else skip("1.64 release: a linked releases/ folder", "no links on this machine");
  }

  { // the tool
    const r = payload(await rpc("tools/call", { name: "spec_export", arguments: { projectDir: p, format: "release", version: "1.0.0" } }));
    ok(r.ok === true && r.stage === "ready" && r.wrote === false && r.version === "1.0.0", "1.64 release: spec_export {format: \"release\", version} = the engine's answer, nothing written without write (got " + js([r.ok, r.stage]) + ")");
  }
};
