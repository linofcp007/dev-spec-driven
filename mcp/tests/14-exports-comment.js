"use strict";
// The comment page (engine/comment-page.js, 1.64): an artifact as blocks a reader points at, and what comes back from it. Its server:
// cli/tests/14-client-comment.js.

const fs = require("fs");
const path = require("path");

exports.run = async ({ ok, all, S, tmp }) => {
  const js = JSON.stringify;
  const p = path.join(tmp, "comment");
  S.initProject(p, ["core"], "en");
  const f = S.createFeature(p, "Pay", ["core"], "x", undefined, "en");
  const file = path.join(f.dir, "requirements.md");
  const MD = ["# Pay", "", "<!-- guidance", "two lines -->", "First **paragraph**", "on two lines.", "", "## Rules ##", "- one", "  - nested", "- two <img src=x onerror=alert(1)>", "", "| a | b |", "|---|---|", "| 1 | 2 |",
    "", "```js", "# not a heading", "", "x()", "```", "> quoted", ""].join("\n");
  fs.writeFileSync(file, MD);
  const doc = S.commentDoc(p, { name: "pay" });

  all("1.64 comment: one block per heading, paragraph, list item (its nested ones inside), table, fence and quote, each on its own line of the file; guidance comments are left out (got " + js((doc.blocks || []).map((b) => [b.line, b.section])) + ")", {
    lines: () => doc.ok && js(doc.blocks.map((b) => b.line)) === js([1, 5, 8, 9, 11, 13, 17, 22]),
    section: () => doc.blocks[1].section === "Pay" && doc.blocks[3].section === "Rules" && doc.blocks[6].section === "Rules",
    nested: () => doc.blocks[3].text.includes("nested") && !doc.blocks[3].text.includes("two"),
    fence: () => doc.blocks[6].text.includes("# not a heading") && doc.blocks[6].text.includes("x()"),
    phase: () => doc.phase === "requirements" && doc.feature === "pay" && doc.memo === null && doc.blocks.every((b) => b.changed === false),
  });

  const page = S.commentHtml(doc, { nonce: "N0NCE", path: "/t/" });
  all("1.64 comment: the page escapes the artifact, runs only its own script and says that it approves nothing", {
    escaped: () => !/<img/i.test(page) && page.includes("&lt;img"),
    scripts: () => (page.match(/<(?:script|style)\b[^>]*>/g) || []).length === 3 && (page.match(/<(?:script|style)\b[^>]*>/g) || []).every((x) => x.includes(" nonce=\"N0NCE\"")),
    nothingLoaded: () => !/(?:src|href)="(?:https?:)?\/\//.test(page) && !/ on[a-z]+="/i.test(page),
    says: () => page.includes(S.msg("en").commentPage.fine) || /approv/i.test(page),
  });

  const back = (comments, decision) => S.commentResult(doc, { decision: decision || "comments", comments });
  const E = String.fromCharCode(27), RLO = String.fromCharCode(0x202e);
  const good = back([{ block: null, text: "All in all fine" }, { block: 4, text: "Why " + E + "[31mtwo" + RLO + "?\r\nReally", quote: "two", line: 999, section: "Fake", file: "/etc/passwd" }, { block: 1, text: "  " }]);
  all("1.64 comment: what comes back is read by block number — the line, the section and the file are the engine's own; control and bidi characters are taken out, an empty comment is none (got " + js(good) + ")", {
    order: () => good.comments.length === 2 && good.comments[0].line === 11 && good.comments[1].line === null,
    own: () => good.comments[0].section === "Rules" && good.comments[0].file === undefined && good.comments[0].quote === "two",
    clean: () => good.comments[0].text === "Why [31mtwo?\nReally",
    quote: () => js(["never said there", "", "***", 7].map((q) => back([{ block: 1, text: "x", quote: q }]).comments[0].quote)) === js(Array(4).fill(back([{ block: 1, text: "x" }]).comments[0].quote)) && back([{ block: 1, text: "x", quote: "paragraph on" }]).comments[0].quote === "paragraph on",
    unseen: () => { const t = back([{ block: 1, text: "a" + [0xad, 0x61c, 0x2060, 0x3164, 0xfeff, 0xe0041].map((n) => String.fromCodePoint(n)).join("") + "b" }]).comments[0].text; return t === "ab"; },
    defaultQuote: () => back([{ block: 2, text: "x" }]).comments[0].quote === "Rules",
    refused: () => [back([{ block: 99, text: "x" }]), back([{ block: 1.5, text: "x" }]), back([{ block: "1", text: "x" }]), back([{ block: 1 }]), back([]), back([], "approve"), S.commentResult(doc, null), S.commentResult(doc, { decision: "comments" }),
      back(Array.from({ length: 201 }, () => ({ block: 1, text: "x" })))].every((r) => r === null),
    fine: () => js(back([], "fine")) === js({ decision: "fine", comments: [] }) && back([{ block: 1, text: "x" }], "fine").decision === "comments", // a comment written is never dropped by the other button
    capped: () => back([{ block: 1, text: "y".repeat(9000) }]).comments[0].text.length <= 4001,
  });

  const wrote = S.commentMemo(p, doc, 4321, "ab".repeat(16));
  fs.writeFileSync(file, MD.replace("First **paragraph**", "Another paragraph"));
  const next = S.commentDoc(p, { name: "pay" });
  fs.writeFileSync(path.join(f.dir, ".execution", "comment-requirements.json"), js({ port: 1, token: "../../x", seen: [] }));
  const forged = S.commentDoc(p, { name: "pay" });
  const ports = [80, 0, -1, 99999, 1.5].map((port) => { fs.writeFileSync(path.join(f.dir, ".execution", "comment-requirements.json"), js({ port, token: "ab".repeat(16), seen: [] })); return S.commentDoc(p, { name: "pay" }).memo; });
  all("1.64 comment: the next round marks what changed since the reader last saw it, at the same address; a memo that is not one is ignored", {
    wrote: () => wrote === true && fs.readFileSync(path.join(f.dir, ".execution", ".gitignore"), "utf8") === "*\n",
    changed: () => js(next.blocks.filter((b) => b.changed).map((b) => b.line)) === js([5]) && next.memo.port === 4321 && next.memo.token === "ab".repeat(16),
    forged: () => forged.ok && forged.memo === null, ports: () => ports.every((m) => m === null),
  });

  const md = path.join(tmp, "note.md");
  fs.writeFileSync(md, "# Note\n\nText.\n");
  fs.writeFileSync(path.join(tmp, "note.exe"), "x");
  fs.writeFileSync(path.join(tmp, "empty.md"), "<!-- only guidance -->\n");
  S.approvePhase(p, "pay", "requirements", "ana", { force: true });
  const after = S.commentDoc(p, { name: "pay" });
  all("1.64 comment: --file takes any markdown file; no phase = the first one written and not approved yet; what can't be shown says why (got " + js([after.phase]) + ")", {
    file: () => { const d = S.commentDoc(p, { file: md }); return d.ok && d.title === "note.md" && d.feature === null && d.memoFile === null && S.commentMemo(p, d, 1, "x") === false; },
    refused: () => js([{ file: path.join(tmp, "note.exe") }, { file: path.join(tmp, "nowhere.md") }, { file: tmp }, { file: path.join(tmp, "empty.md") }, { name: "nope" }, { name: "pay", phase: "../x" }, { name: "pay", phase: "eval-plan" }]
      .map((o) => S.commentDoc(p, o).code).map((c, i) => (i === 4 ? "f" : c))) === js(["bad-file", "bad-file", "bad-file", "empty", "f", "bad-phase", "empty"]),
    nextPhase: () => after.ok && after.phase === "design",
  });
  ok(["pt", "pt-BR", "es"].every((l) => { const M = S.msg(l).commentPage; return Object.keys(S.msg("en").commentPage).every((k) => M[k] !== undefined); }), "1.64 comment: every text of the page exists in PT, PT-BR and ES");
};
