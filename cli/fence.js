"use strict";

/**
 * The fence of `dev-spec buttons` (1.64): a small proxy on this machine that EVERY request of a walked page goes through, one gate per page.
 * The browser has too many ways to send something — a worker, a shared worker, a beacon as the page closes, fetchLater, a tab the press
 * opened — for a rule inside the page, or in the browser library, to see them all. Here there is one way out, and it is this one.
 *
 *   openFence()    → { gate(), close() }
 *   gate()         → a promise of { server ("http://127.0.0.1:<port>", the page's proxy), seen (requests so far), failed (the last address
 *                    that did not answer: its error code), hold(onCut), shut() }
 *     as it opens     everything goes through: the page's own loading
 *     hold(onCut, o)  from the press on: a request that is not GET / HEAD / OPTIONS, and any message on a WebSocket, is reported
 *                     (onCut(method | "WS", url, page)) and never sent; to the page the server is just slow. o.acts(url, dest): what the
 *                     walk does not want is held too, wherever it came from (a redirect is seen only here); dest: what the browser
 *                     says it is for (sec-fetch-dest). o.writes: only that second rule
 *     shut()          before the page closes: every connection ends and nothing goes through any more — what a page sends as it leaves,
 *                     or a request that was still in the browser's hands, meets a closed gate. The gate keeps its port until close(), so
 *                     no later page's gate can be mistaken for it.
 *
 * https is opened here with a certificate made for this walk (the page is told to accept it), else a write in it could not be told from
 * a read; the real server's certificate is checked, but on this machine, where development ones are self-signed.
 */

const crypto = require("crypto");
const http = require("http");
const https = require("https");
const net = require("net");
const tls = require("tls");
const path = require("path");

const PROBE = require(path.join(__dirname, "..", "mcp", "lib", "probe.js"));
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

// ---- a self-signed certificate, in DER by hand (Node core reads certificates and makes none) ------------------------------------------
const der = (tag, ...parts) => {
  const b = Buffer.concat(parts), n = b.length;
  return Buffer.concat([Buffer.from([tag, ...(n < 128 ? [n] : n < 256 ? [0x81, n] : [0x82, n >> 8, n & 255])]), b]);
};
function makeCert() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
  const ecdsaSha256 = der(0x30, Buffer.from("06082a8648ce3d040302", "hex"));
  const name = der(0x30, der(0x31, der(0x30, Buffer.from("0603550403", "hex"), der(0x0c, Buffer.from("dev-spec walk")))));
  const at = (ms) => der(0x17, Buffer.from(new Date(ms).toISOString().replace(/\D/g, "").slice(2, 14) + "Z"));
  const tbs = der(0x30, der(0xa0, der(0x02, Buffer.from([2]))), der(0x02, Buffer.concat([Buffer.from([1]), crypto.randomBytes(15)])), ecdsaSha256, name,
    der(0x30, at(Date.now() - 864e5), at(Date.now() + 2 * 864e5)), name, publicKey.export({ type: "spki", format: "der" }));
  const cert = der(0x30, tbs, ecdsaSha256, der(0x03, Buffer.from([0]), crypto.sign("sha256", tbs, privateKey)));
  return { key: privateKey.export({ type: "pkcs8", format: "pem" }), cert: `-----BEGIN CERTIFICATE-----\n${cert.toString("base64").match(/.{1,64}/g).join("\n")}\n-----END CERTIFICATE-----\n` };
}

const HEADERS_MAX = 256 * 1024; // as much as a browser takes; Node's own limit is 16 KB
const HOP = new Set(["proxy-connection", "proxy-authorization"]);
const without = (raw) => { const out = []; for (let i = 0; i < raw.length; i += 2) if (!HOP.has(raw[i].toLowerCase())) out.push(raw[i], raw[i + 1]); return out; };
const headersOf = (raw) => { const h = {}; const list = without(raw); for (let i = 0; i < list.length; i += 2) { const k = list[i]; h[k] = h[k] === undefined ? list[i + 1] : [].concat(h[k], list[i + 1]); } return h; };

function openFence() {
  let secure = null; // the certificate: made only when a page needs it
  const gates = [];

  function gate() {
    let state = "open", onCut = () => {}, acts = () => false, writes = false;
    const sockets = new Set();
    const agents = { "http:": new http.Agent({ keepAlive: true }), "https:": new https.Agent({ keepAlive: true }) };
    const G = { server: null, seen: 0, failed: null };
    const keep = (s) => { if (state === "shut") { s.destroy(); return false; } sockets.add(s); s.on("close", () => sockets.delete(s)); s.on("error", () => { /* the other side left */ }); return true; };
    // where a request goes: a proxy request names it whole; inside a tunnel the tunnel does
    const target = (req) => { try { return new URL(/^[a-z]+:\/\//i.test(req.url) ? req.url : req.socket.tunnel + req.url); } catch { return null; } };
    const ask = (req, u) => {
      const s = u.protocol === "https:", host = u.hostname.replace(/^\[|\]$/g, "");
      return (s ? https : http).request({ host: /\.localhost$/i.test(host) ? "localhost" : host, port: u.port || (s ? 443 : 80), method: req.method, path: u.pathname + u.search, headers: headersOf(req.rawHeaders),
        agent: req.headers.upgrade ? false : agents[u.protocol], autoSelectFamily: true, maxHeaderSize: HEADERS_MAX, ...(s ? { rejectUnauthorized: !PROBE.isLoopbackUrl(u), ...(net.isIP(host) ? {} : { servername: host }) } : {}) });
    };
    const noAnswer = (e) => { G.failed = (e && e.code) || "error"; };

    const onRequest = (req, res) => {
      G.seen++;
      const u = target(req);
      if (state === "shut" || !u || !/^https?:$/.test(u.protocol)) return req.socket.destroy();
      if (state === "held") {
        const dest = req.headers["sec-fetch-dest"] || "", page = dest === "document";
        const write = !SAFE_METHODS.has(req.method);
        if ((write && !writes) || acts(u, dest)) {
          onCut(req.method, u.href, page);
          if (page && (!write || writes)) { res.writeHead(204); res.end(); } // the browser stays where it was (left waiting, it would not close)
          return undefined; // else never answered: its connection ends with the gate
        }
      }
      const up = ask(req, u);
      up.on("response", (r) => {
        if (state === "shut") return r.destroy();
        res.writeHead(r.statusCode, r.statusMessage, without(r.rawHeaders));
        res.flushHeaders(); // now: an answer can say it is there long before its first word (a live feed)
        r.pipe(res);
        r.on("error", () => res.destroy());
      });
      up.on("error", (e) => { noAnswer(e); if (res.headersSent) res.destroy(); else { res.writeHead(502); res.end(); } });
      res.on("close", () => { if (!res.writableFinished) up.destroy(); });
      req.pipe(up);
    };
    // a WebSocket: the server's side flows; the page's side only until the gate is held
    const onUpgrade = (req, socket, head) => {
      G.seen++;
      const u = target(req);
      if (state === "shut" || !u) return socket.destroy();
      if (u.protocol === "ws:" || u.protocol === "wss:") u.protocol = u.protocol === "ws:" ? "http:" : "https:";
      const up = ask(req, u);
      const say = (r) => `HTTP/1.1 ${r.statusCode} ${r.statusMessage}\r\n${r.rawHeaders.map((x, i) => (i % 2 ? x + "\r\n" : x + ": ")).join("")}\r\n`;
      up.on("upgrade", (r, server, first) => {
        if (!keep(server)) return socket.destroy();
        socket.write(say(r));
        if (first.length) socket.write(first);
        server.pipe(socket);
        const pass = (d) => { if (state === "open" || (state === "held" && writes)) { G.talks = Date.now(); server.write(d); } else if (state === "held") onCut("WS", u.href); };
        if (head.length) pass(head);
        socket.on("data", pass);
        socket.on("close", () => server.destroy());
        server.on("close", () => socket.destroy());
      });
      up.on("response", (r) => { socket.write(say(r)); r.pipe(socket); });
      up.on("error", (e) => { noAnswer(e); socket.destroy(); });
      up.end();
    };
    const serve = () => { const s = http.createServer({ maxHeaderSize: HEADERS_MAX }, onRequest); s.on("upgrade", onUpgrade); s.on("clientError", (_, k) => k.destroy()); s.keepAliveTimeout = 60000; s.requestTimeout = 0; s.headersTimeout = 60000; return s; };
    const inner = serve(), proxy = serve();
    // a tunnel (https, and every WebSocket): opened here, never passed on unread
    proxy.on("connect", (req, socket, head) => {
      if (!keep(socket)) return;
      socket.write("HTTP/1.1 200 OK\r\n\r\n");
      if (head.length) socket.unshift(head);
      socket.once("readable", () => {
        const first = socket.read(1);
        if (!first) return socket.destroy();
        socket.unshift(first);
        let s = socket;
        if (first[0] === 22) { // a TLS hello
          secure = secure || tls.createSecureContext(makeCert());
          s = new tls.TLSSocket(socket, { isServer: true, secureContext: secure, ALPNProtocols: ["http/1.1"] });
          s.on("error", () => socket.destroy());
        }
        s.tunnel = (first[0] === 22 ? "https://" : "http://") + req.url;
        inner.emit("connection", s);
      });
    });
    proxy.on("connection", keep);
    Object.assign(G, {
      hold: (cb, o) => { if (state !== "open") return; state = "held"; onCut = cb; if (o && o.acts) acts = o.acts; writes = !!(o && o.writes); },
      shut: () => { state = "shut"; for (const s of [...sockets]) s.destroy(); for (const a of Object.values(agents)) a.destroy(); },
      close: () => { G.shut(); proxy.close(); inner.close(); },
    });
    gates.push(G);
    return new Promise((resolve, reject) => {
      proxy.on("error", reject);
      proxy.listen(0, "127.0.0.1", () => { G.server = "http://127.0.0.1:" + proxy.address().port; resolve(G); });
    });
  }
  return { gate, close: () => gates.forEach((g) => g.close()) };
}

module.exports = { openFence, makeCert, SAFE_METHODS };
