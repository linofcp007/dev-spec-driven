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
      wrote: () => w.ok && w.stage === "written" && w.wrote === true && /\n_Since: 2026-06-01_\n_Reported: \d{4}-\d{2}-\d{2}_\n/.test(stamped),
      offline: () => /default-src 'none'/.test(html) && !/(?:src|href)="https?:/.test(html) && (html.match(/role="tabpanel"/g) || []).length === 3,
      before: () => /Catalogue/.test(html) && !/New database/.test(html), // already there before; the internal one is told to nobody
      next: () => js(names(list.untold)) === js([pdf]) && js(names(d.facts)) === js([pdf]) && d.since === "2026-06-20",
      counts: () => js(two.counts.version) === js({ new: 1, improved: 0, fixed: 1 }) && js(two.counts.last) === js(two.counts.version) && js(two.counts.all) === js({ new: 2, improved: 0, fixed: 1 }),
      escaped: () => !page.includes("<script>x") && page.includes("&lt;script&gt;x") && !/href="javascript:/i.test(page),
      stable: () => first.ok && js(first.counts.all) === js(w.counts.all) && (fs.readFileSync(at("1.0.0", "notes.md"), "utf8").match(/_Reported:/g) || []).length === 1,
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
