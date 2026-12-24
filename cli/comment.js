"use strict";

/**
 * `dev-spec comment <feature> [phase]` · `--file <path.md>` (1.64): the plan as a page in the user's own browser, where they click a
 * paragraph and write next to it, instead of describing in the chat which line they mean. The command waits, prints what they wrote
 * and ends. The page is the engine's (engine/comment-page.js); this is its server.
 *
 * The server answers this machine alone, and one page of it: it listens on 127.0.0.1, every address holds a random token, the Host
 * header must be its own (a web site that points its name at 127.0.0.1 gets nothing), and what is posted must come from its own page
 * (Origin) as JSON, at most BODY_MAX. The page loads nothing from anywhere (Content-Security-Policy). It never approves a phase.
 *
 * One answer ends it. The next round listens at the same address (the feature's .execution/comment-<phase>.json): the tab that is
 * still open loads it by itself, with what changed marked, and no second tab opens.
 */

const http = require("http");
const crypto = require("crypto");
const path = require("path");
const B = require(path.join(__dirname, "browser.js"));

const TIMEOUT_DEFAULT_S = 1800;
const BODY_MAX = 1024 * 1024;
const TAB_WAIT_MS = 3500; // the open tab asks every 2 s

// o: { spec, projectDir, doc (commentDoc's), timeoutS, open (false: only print the address), onUrl }
// → { ok, decision, comments } | { ok: false, code: "timeout" | "no-server", error? }
function serveComments(o) {
  const { spec, doc } = o;
  const memo = doc.memo;
  const token = memo ? memo.token : crypto.randomBytes(16).toString("hex");
  const base = `/${token}/`;
  return new Promise((resolve) => {
    let timer = null, opener = null, ended = false, seen = false, port = 0;
    const sockets = new Set();
    const end = (r) => {
      if (ended) return;
      ended = true;
      clearTimeout(timer); clearTimeout(opener);
      server.close();
      setTimeout(() => sockets.forEach((s) => s.destroy()), 300); // the answer is out first
      resolve(r);
    };
    const reply = (res, status, type, body, more) => {
      res.writeHead(status, { "content-type": type + "; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer", "cross-origin-resource-policy": "same-origin", ...more });
      res.end(body);
    };
    const no = (res, status) => reply(res, status, "text/plain", "");
    const server = http.createServer((req, res) => {
      const self = "127.0.0.1:" + port;
      if (req.headers.host !== self || !String(req.url).startsWith(base)) return no(res, 404);
      const at = req.url.slice(base.length);
      if (req.method === "GET" && at === "") {
        seen = true;
        const nonce = crypto.randomBytes(16).toString("base64");
        return reply(res, 200, "text/html", spec.commentHtml(doc, { nonce, path: base }), { "content-security-policy":
          `default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'` });
      }
      if (req.method === "GET" && at === "state") { seen = true; return reply(res, 200, "application/json", "{}"); }
      if (req.method !== "POST" || at !== "send") return no(res, 404);
      if (req.headers.origin !== "http://" + self || !/^application\/json\b/i.test(String(req.headers["content-type"]))) return no(res, 403);
      const chunks = [];
      let size = 0;
      req.on("data", (c) => { size += c.length; if (size > BODY_MAX) { no(res, 413); req.destroy(); } else chunks.push(c); });
      req.on("end", () => {
        if (size > BODY_MAX) return;
        let r = null;
        try { r = spec.commentResult(doc, JSON.parse(Buffer.concat(chunks).toString("utf8"))); } catch { r = null; }
        if (!r) return no(res, 400);
        res.on("close", () => end({ ok: true, ...r }));
        reply(res, 200, "application/json", "{}", { connection: "close" });
      });
    });
    server.on("connection", (s) => { sockets.add(s); s.on("close", () => sockets.delete(s)); });
    let again = !!memo;
    server.on("error", (e) => {
      if (again) { again = false; return server.listen(0, "127.0.0.1"); } // the last address is taken: another one
      end({ ok: false, code: "no-server", error: e.message });
    });
    server.on("listening", () => {
      port = server.address().port;
      spec.commentMemo(o.projectDir, doc, port, token);
      const url = `http://127.0.0.1:${port}${base}`;
      if (o.onUrl) o.onUrl(url);
      if (o.open !== false) opener = setTimeout(() => { if (!seen) B.openUrl(url); }, again ? TAB_WAIT_MS : 0);
      timer = setTimeout(() => end({ ok: false, code: "timeout" }), (o.timeoutS || TIMEOUT_DEFAULT_S) * 1000);
    });
    server.listen(memo ? memo.port : 0, "127.0.0.1");
  });
}

module.exports = { serveComments, TIMEOUT_DEFAULT_S };
