"use strict";
// For the client and the reader (1.64): dev-spec release (= spec_export {format: "release"}) and dev-spec comment, whose server
// (cli/comment.js) answers this machine's own page alone.

const fs = require("fs");
const http = require("http");
const path = require("path");

exports.run = async ({ ok, all, runIn, spawnIn, tmp, require, __dirname }) => {
  const js = JSON.stringify;
  const S = require(path.join(__dirname, "..", "mcp", "lib", "spec.js"));
  const { serveComments } = require(path.join(__dirname, "comment.js"));
  const p = path.join(tmp, "client");
  S.initProject(p, ["core"], "en");
  const f = S.createFeature(p, "Pay", ["core"], "x", undefined, "en");
  const run = (...a) => runIn([...a, "--project", p]);

  { // release: the CLI's words and exit codes
    const none = run("release"), would = run("release", "1.0.0"), draft = run("release", "1.0.0", "--write"), fill = run("release", "1.0.0", "--write"), bad = run("release", "../x");
    const j = JSON.parse(spawnIn(["release", "1.0.0", "--json", "--project", p]).stdout);
    all("1.64: dev-spec release — the versions, a dry draft, the draft, then a refusal (exit 1) naming each thing missing (got " + js([none.code, would.code, draft.code, fill.code, bad.code]) + ")", {
      none: () => none.code === 0 && /cli[\\/]dev-spec\.js" release <version> --write/.test(none.out),
      would: () => would.code === 0 && draft.code === 0 && draft.out.includes(path.join("1.0.0", "notes.md")),
      fill: () => fill.code === 1 && (fill.out.match(/✗/g) || []).length === 2,
      json: () => j.ok === true && j.stage === "fill" && js(j.problems.map((x) => x.code)) === js(["summary", "empty"]),
      bad: () => bad.code === 1 && !fs.existsSync(path.join(p, ".specs", "exports", "x")),
    });
  }

  // the server, without a browser: a request as each kind of caller would make it
  const ask = (url, o) => new Promise((resolve) => {
    const u = new URL(url);
    const r = http.request({ host: "127.0.0.1", port: u.port, path: (o && o.path) || u.pathname, method: (o && o.method) || "GET", headers: (o && o.headers) || {}, agent: false }, (res) => {
      let b = ""; res.setEncoding("utf8"); res.on("data", (c) => { b += c; }); res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, body: b }));
    });
    r.on("error", (e) => resolve({ status: 0, error: e.code }));
    r.end(o && o.body);
  });
  const serve = (doc, more) => { let url; const done = serveComments({ spec: S, projectDir: p, doc, timeoutS: 60, open: false, onUrl: (u) => { url = u; }, ...more }); return new Promise((ready) => { const t = setInterval(() => { if (url) { clearInterval(t); ready({ url, done }); } }, 5); }); };
  const doc = S.commentDoc(p, { name: "pay" });
  const first = await serve(doc);
  const origin = new URL(first.url).origin, json = { "content-type": "application/json", origin };
  const body = js({ decision: "comments", comments: [{ block: 0, text: "Shorter, please" }] });
  const send = (headers, b, method) => ask(first.url, { path: new URL(first.url).pathname + "send", method: method || "POST", headers, body: b === undefined ? body : b });
  const page = await ask(first.url);
  const wrong = {
    token: await ask(first.url, { path: "/" + "0".repeat(32) + "/" }), root: await ask(first.url, { path: "/" }), host: await ask(first.url, { headers: { host: "evil.example" } }),
    noOrigin: await send({ "content-type": "application/json" }), otherOrigin: await send({ ...json, origin: "http://evil.example" }), nullOrigin: await send({ ...json, origin: "null" }),
    form: await send({ "content-type": "text/plain", origin }), notJson: await send(json, "{"), noDecision: await send(json, js({ comments: [] })), stray: await send(json, js({ decision: "comments", comments: [{ block: 9999, text: "x" }] })),
    put: await send(json, body, "PUT"), big: await send(json, "x".repeat(1024 * 1024 + 10)),
  };
  const sent = await send(json), answer = await first.done;
  const gone = await ask(first.url);
  const statuses = Object.fromEntries(Object.entries(wrong).map(([k, r]) => [k, r.status]));
  all("1.64: dev-spec comment — the page on 127.0.0.1 behind a random address; another host, address, origin or kind of request gets nothing, and none of it ends the wait (got " + js(statuses) + ")", {
    page: () => page.status === 200 && /^http:\/\/127\.0\.0\.1:\d+\/[0-9a-f]{32}\/$/.test(first.url) && /default-src 'none'/.test(page.headers["content-security-policy"]) && !/unsafe-inline/.test(page.headers["content-security-policy"]) &&
      page.headers["cache-control"] === "no-store" && page.headers["referrer-policy"] === "no-referrer" && page.headers["access-control-allow-origin"] === undefined,
    notFound: () => [wrong.token, wrong.root, wrong.host, wrong.put].every((r) => r.status === 404 && r.body === ""),
    forbidden: () => [wrong.noOrigin, wrong.otherOrigin, wrong.nullOrigin, wrong.form].every((r) => r.status === 403),
    badBody: () => [wrong.notJson, wrong.noDecision, wrong.stray].every((r) => r.status === 400) && [413, 0].includes(wrong.big.status),
    answered: () => sent.status === 200 && answer.ok && answer.decision === "comments" && answer.comments[0].line === 1 && answer.comments[0].text === "Shorter, please",
    ended: () => gone.status === 0,
    nothingApproved: () => !JSON.parse(fs.readFileSync(path.join(f.dir, ".state.json"), "utf8")).approvals || !JSON.parse(fs.readFileSync(path.join(f.dir, ".state.json"), "utf8")).approvals.requirements,
  });

  fs.appendFileSync(path.join(f.dir, "requirements.md"), "\nA new last paragraph.\n");
  const second = await serve(S.commentDoc(p, { name: "pay" }));
  const page2 = await ask(second.url);
  await ask(second.url, { path: new URL(second.url).pathname + "send", method: "POST", headers: json, body: js({ decision: "fine", comments: [] }) });
  const fine = await second.done;
  all("1.64: dev-spec comment — the next round is at the same address, the changed paragraph marked; \"it's fine\" is an answer and no approval", {
    same: () => second.url === first.url, marked: () => /class="b new"/.test(page2.body) && !/class="b new"/.test(page.body), fine: () => fine.ok && fine.decision === "fine" && fine.comments.length === 0,
  });

  const late = await serve(S.commentDoc(p, { name: "pay" }), { timeoutS: 0.2 });
  const out = await late.done;
  const refused = [["comment"], ["comment", "nope"], ["comment", "pay", "budget"], ["comment", "--file", path.join(tmp, "nowhere.md")], ["comment", "pay", "--timeout", "0"], ["comment", "pay", "--file", "x.md"]].map((a) => run(...a).code);
  ok(out.ok === false && out.code === "timeout" && refused.every((c) => c > 0), "1.64: dev-spec comment — nobody answering ends it with `timeout`; an unknown feature, phase or file is refused before anything is served (got " + js([out, refused]) + ")");
};
