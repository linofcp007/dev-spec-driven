"use strict";
// dev-spec test-review (1.65), the parts that need no other tool: the planner against an independent oracle, the fence, the copy and its links,
// the marks of a Rust file, the lists, the report, the command's refusals. What runs a real suite: 15-quality-test-review-runs.js.

const cp = require("child_process");
const fs = require("fs");
const path = require("path");

// Loaded in a process of its own (the probe patches fs for good): every way out while a test runs, and what stays possible.
const WAYS = `
const fs = require("fs"), path = require("path"), cp = require("child_process"), W = process.env.DEV_SPEC_PROBE_ROOT, O = process.env.FX_OUT, r = {};
const t = (k, f) => { try { f(); r[k] = "done"; } catch (e) { r[k] = e.code || e.message; } };
t("in: a program before any test", () => cp.spawnSync(process.execPath, ["-v"]));
globalThis.__vitest_worker__ = { filepath: path.resolve("x.test.js"), current: { type: "test", name: "a test", suite: { name: "s", type: "suite" } } };
process.__dsp(1, globalThis);
t("in: write", () => fs.writeFileSync(path.join(W, "a.txt"), "x"));
t("in: read outside", () => fs.readFileSync(path.join(O, "keep.txt")));
t("write", () => fs.writeFileSync(path.join(O, "a.txt"), "x"));
t("append", () => fs.appendFileSync(path.join(O, "keep.txt"), "x"));
t("rm", () => fs.rmSync(O, { recursive: true }));
t("up and out", () => fs.rmSync(path.join(W, "..", path.basename(O)), { recursive: true }));
t("rename out", () => fs.renameSync(path.join(W, "a.txt"), path.join(O, "b.txt")));
try { fs.symlinkSync(O, path.join(W, "l"), "junction"); } catch { /* no links here */ }
if (fs.existsSync(path.join(W, "l"))) { t("through a link", () => fs.writeFileSync(path.join(W, "l", "b.txt"), "x")); t("unlink through one", () => fs.unlinkSync(path.join(W, "l", "keep.txt"))); }
t("open to write", () => fs.openSync(path.join(O, "c.txt"), "w"));
t("spawnSync", () => cp.spawnSync(process.execPath, ["-v"]));
t("exec", () => cp.exec("node -v"));
t("kill", () => process.kill(999999));
t("a worker", () => new (require("worker_threads").Worker)("0", { eval: true }));
t("a datagram", () => require("dgram").createSocket("udp4").unref().send("x", 80, "192.0.2.1"));
t("a hard link to one", () => fs.linkSync(path.join(O, "keep.txt"), path.join(W, "h.txt")));
t("another URL class", () => fs.writeFileSync(Object.assign(Object.create({ protocol: "file:" }), { href: require("url").pathToFileURL(path.join(O, "u.txt")).href }), "x"));
t("a path in bytes", () => fs.unlinkSync(new Uint8Array(Buffer.from(path.join(O, "keep.txt")))));
(async () => {
  for (const [k, f] of [["promise write", () => fs.promises.writeFile(path.join(O, "d.txt"), "x")], ["promisified exec", () => require("util").promisify(cp.exec)("node -v")]]) { try { await f(); r[k] = "done"; } catch (e) { r[k] = e.code || e.message; } }
  await new Promise((ok) => { const s = require("net").connect({ host: "192.0.2.1", port: 80 }); s.on("error", (e) => { r["another machine"] = e.code; ok(); }); s.on("connect", ok); });
  const m = await import("node:fs");
  t("import { rmSync }", () => m.rmSync(O, { recursive: true }));
  globalThis.__vitest_worker__.current = null;
  t("what a test left behind", () => fs.rmSync(O, { recursive: true }));
  t("a program after a test", () => cp.spawnSync(process.execPath, ["-v"]));
  console.log(JSON.stringify({ r, left: fs.readdirSync(O) }));
})();
`;

exports.run = async ({ all, eq, spawnIn, runAsync, tmp, require, __dirname }) => {
  const js = JSON.stringify, D = path.join(__dirname, "test-review"), at = path.join(tmp, "review");
  fs.mkdirSync(at, { recursive: true });
  const { Review, ALL } = require(path.join(D, "plan.js")), C = require(path.join(D, "copy.js")), RS = require(path.join(D, "mark-rust.js")), L = require(path.join(D, "lists.js")), R = require(path.join(D, "runners.js"));

  { // the planner: random suites whose truth is known — it ends, asks nothing twice, and never says what is not so
    let seed = 7, bad = 0, first = "", most = 0;
    const rnd = (n) => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) % n; };
    const KINDS = ["fn", "answer", "inner", "if", "seen", "file", "value", "value"], B = ["fn", "answer", "inner", "if"], seen = {};
    const wrong = (what) => { bad++; first = first || what; };
    for (let k = 0; k < 120; k++) {
      const nT = 1 + rnd(40), nP = 1 + rnd(80), noValues = k % 5 === 0, places = new Map(), tests = [], covers = new Map(), ways = new Map(), sees = new Map(), whole = new Map();
      for (let i = 1; i <= nP; i++) { const kind = KINDS[rnd(8)]; places.set(i, { id: i, kind: noValues && kind === "value" ? "fn" : kind, name: "f" + i, file: "a", line: i }); }
      for (let i = 0; i < nT; i++) {
        const t = `f${rnd(4)}\tt${i}`, runs = new Set(), v = new Set(), p = rnd(5);
        for (let j = rnd(16); j > 0; j--) { const id = 1 + rnd(nP); runs.add(id); if ([...B, "value"].includes(places.get(id).kind) && rnd(5) < p) v.add(id); }
        tests.push(t); covers.set(t, runs); ways.set(t, new Set([...runs].filter(() => rnd(9) === 0).map((id) => id * 4 + 1 + rnd(3)))); sees.set(t, v); whole.set(t, [...v].some((id) => B.includes(places.get(id).kind)) || rnd(3) === 0);
      }
      const r = new Review(tests, covers, places, { want: 4, ways }), stopped = new Set();
      for (let n = 0; ; n++) {
        const taken = new Map(), plans = [];
        for (let lane = rnd(3); lane >= 0; lane--) {
          const p = r.next(plans.length ? taken : null);
          if (!p.size) break;
          for (const [t, id] of p) {
            if (!taken.has(t)) taken.set(t, new Set());
            if (taken.get(t).has(id) || r.tried(t, id)) wrong("asked twice");
            if (id !== ALL && !covers.get(t).has(id)) wrong("asked of a test that does not run it");
            taken.get(t).add(id);
          }
          plans.push(p);
        }
        if (!plans.length) break;
        if (n > 400) { wrong("does not end"); break; }
        most = Math.max(most, n);
        for (const p of plans) { // one in forty is lost, one in sixty stopped by the fence
          const held = new Set([...p.keys()].filter(() => !rnd(60)));
          for (const t of held) stopped.add(t);
          r.record(p, new Map([...p].filter(([t]) => rnd(40) && !held.has(t)).map(([t, id]) => [t, id === ALL ? whole.get(t) : sees.get(t).has(id)])), held);
        }
      }
      const missers = (id) => tests.every((u) => !covers.get(u).has(id) || !sees.get(u).has(id));
      for (const t of tests) {
        const v = r.verdict(t), s = sees.get(t), can = [...covers.get(t)].filter((id) => B.includes(places.get(id).kind)), green = [...r.green.get(t)].filter((id) => places.get(id).kind !== "value");
        seen[v.verdict] = (seen[v.verdict] || 0) + 1;
        if ((v.verdict === "no-code") !== [...covers.get(t)].every((id) => places.get(id).kind === "file")) wrong("no-code " + t);
        if (v.verdict === "silent" && (whole.get(t) || green.length < Math.min(24, can.length) || green.some((id) => s.has(id)) || !v.missed.every(missers))) wrong("silent " + t);
        if (v.verdict === "silent" && stopped.has(t)) wrong("silent, and the fence stopped it " + t);
        if (v.verdict === "keeps" && ![...s].some((id) => tests.every((u) => u === t || !covers.get(u).has(id) || !sees.get(u).has(id)))) wrong("keeps " + t);
        if (v.verdict === "repeated" && (noValues || [...r.red.get(t)].some((id) => !sees.get(v.by).has(id)) || [...covers.get(t)].some((id) => places.get(id).kind !== "file" && !covers.get(v.by).has(id)) || [...ways.get(t)].some((w) => !ways.get(v.by).has(w)))) wrong("repeated " + t);
      }
      if (!r.missed().every((m) => missers(m.id))) wrong("missed");
    }
    all("1.65 test review: 120 random suites whose truth is known — it ends, asks nothing twice, and no verdict says what is not so (first: " + first + "; " + js(seen) + ")", {
      none: bad === 0, every: ["keeps", "notices", "repeated", "silent", "no-code"].every((k) => seen[k] > 5), short: most < 200,
    });
  }

  { // the two shapes a coarser rule got wrong on real projects
    const places = new Map([[1, { id: 1, kind: "fn" }], [2, { id: 2, kind: "answer" }], [3, { id: 3, kind: "if" }], [4, { id: 4, kind: "value" }], [5, { id: 5, kind: "fn" }], [6, { id: 6, kind: "if" }]]);
    const review = (sees, ways) => {
      const tests = Object.keys(sees), r = new Review(tests, new Map(tests.map((t) => [t, new Set(places.keys())])), places, { want: 4, ways: new Map(Object.entries(ways || {}).map(([t, w]) => [t, new Set(w)])) });
      for (let p; (p = r.next(null)).size;) r.record(p, new Map([...p].map(([t, id]) => [t, sees[t].includes(id)])));
      return Object.fromEntries(tests.map((t) => [t.split("\t")[1], r.verdict(t).verdict]));
    };
    eq(review({ "a\trefuses a wrong date": [2], "a\taccepts": [1, 2, 3] }), { "refuses a wrong date": "notices", accepts: "keeps" }, "1.65 test review: a test of a refusal misses a function that answers nothing, not one that answers yes — never silent");
    eq(review({ "a\tthe usual case": [1, 3, 5], "a\tat the limit": [1, 3, 4, 5], "a\tthe usual case again": [1, 3, 5] }), { "the usual case": "repeated", "at the limit": "keeps", "the usual case again": "repeated" }, "1.65 test review: the number tells the test of a limit from the usual case; two that notice the same are one");
    const same = { "a\tthe usual case": [1, 3, 5], "a\tthe other side of the condition": [1, 3, 5] };
    eq(review(same, { "a\tthe usual case": [13], "a\tthe other side of the condition": [14] }), { "the usual case": "notices", "the other side of the condition": "notices" }, "1.65 test review: two tests that notice the same and go different ways through a condition are two");
    eq(review(same, { "a\tthe usual case": [13], "a\tthe other side of the condition": [13, 14] }), { "the usual case": "repeated", "the other side of the condition": "notices" }, "1.65 test review: … one that goes both ways can stand in for the other, never the other way round");
  }

  { // a big suite: the ones that may be useless are asked first, and the set-up every test runs is nobody's subject
    const places = new Map(Array.from({ length: 40 }, (_, i) => [i + 1, { id: i + 1, kind: "fn" }])), tests = ["a\tquiet", "a\tbeside it", ...Array.from({ length: 8 }, (_, i) => "f" + i + "\tloud")];
    const covers = new Map(tests.map((t, i) => [t, new Set(i ? [1, 2, 3, i + 3] : Array.from({ length: 30 }, (_, k) => k + 11))])), r = new Review(tests, covers, places, { want: 4 }), about = [];
    for (let p; (p = r.next(null)).size;) { const more = r.next(new Map([...p].map(([t, id]) => [t, new Set([id])]))); about.push([p, more].map((x) => new Set([...x.keys()].map((t) => t.split("\t")[0])))); r.record(p, new Map([...p].map(([t, id]) => [t, id === 4294967295 ? t !== tests[0] : id === 3]))); }
    const C = require(path.join(D, "../test-review.js")).leaveOutCommon, reach = (files) => new Map(Array.from({ length: files * 2 }, (_, i) => [`f${i % files}\tt${i}`, new Set(i ? [1, 2, 10 + i] : [2, 10])]));
    const six = reach(6), four = reach(4), x = C([...six.keys()], six, { f0: [1, 7], f1: [7], f2: [7], f3: [7], f4: [7], f5: [7, 9] }), y = C([...four.keys()], four, { f0: [7] });
    all("1.65 test review: a run is of the files of the tests that stayed green with everything broken, until they are judged; what nine in ten tests of five files run is their set-up", {
      first: about[0][0].size === 9, quiet: about.slice(1, 25).every(([p, more]) => js([...p]) === js(["a"]) && [...more].every((f) => f === "a")), then: about.length > 25 && about[25][0].size === 8, silent: r.verdict(tests[0]).verdict === "silent",
      common: js([...six.values()].map((s) => [...s])) === js(Array.from({ length: 12 }, (_, i) => [10 + i])) && x.tests.size === 12 && js([...x.setup]) === js([7]), few: four.get("f1\tt1").size === 3 && !y.tests.size && !y.setup.size,
    });
  }

  { // the fence
    const work = path.join(at, "work"), out = path.join(at, "outside");
    for (const d of [work, out]) fs.mkdirSync(d, { recursive: true });
    fs.writeFileSync(path.join(out, "keep.txt"), "mine");
    const file = path.join(at, "ways.js");
    fs.writeFileSync(file, WAYS);
    const p = cp.spawnSync(process.execPath, ["--require", path.join(D, "probe.cjs"), file], { cwd: at, encoding: "utf8", env: { ...process.env, DEV_SPEC_PROBE_OUT: work, DEV_SPEC_PROBE_ROOT: work, FX_OUT: out } });
    let got = { r: {}, left: [] };
    try { got = JSON.parse(p.stdout); } catch { /* the row says it */ }
    const open = Object.keys(got.r).filter((k) => !k.startsWith("in: ") && got.r[k] === "done"), shut = Object.keys(got.r).filter((k) => k.startsWith("in: ") && got.r[k] !== "done");
    all("1.65 the fence: while a test runs and after it, nothing outside is written or removed (a link, `..`, a promise, an import too), no program, no worker, no other machine; inside, and before the first test, all works (" + js({ open, shut }) + (p.stderr || "").slice(0, 200) + ")", {
      ways: Object.keys(got.r).length >= 21, open: open.length === 0, shut: shut.length === 0, kept: js(got.left) === js(["keep.txt"]) && fs.readFileSync(path.join(out, "keep.txt"), "utf8") === "mine",
    });
    const told = [];
    R.readHits(work, { place() {}, fence: (k, what) => told.push([R.splitKey(k)[1], what]) });
    all("1.65 the fence writes down which test it refused, and what", { all: told.length >= 19 && told.filter(([n]) => n === "s a test").length === told.length - 2 && told.filter(([n]) => n === "").length === 2, what: told.some(([, w]) => w.startsWith("start ")) && told.some(([, w]) => w.startsWith("connect to 192.0.2.1")) });
  }

  { // the environment: no secret, a home of its own, no way out
    const out = ["API_TOKEN", "DB_PASSWORD", "SECRET", "AWS_SECRET_ACCESS_KEY", "SSH_AUTH_SOCK", "PGPASSWORD", "MYSQL_PWD", "npm_config__authToken", "SLACK_WEBHOOK_URL", "LATEST_API_KEY"];
    const e = R.reviewEnv({ PATH: "p", PWD: "/here", TEST_DB_PASSWORD: "t", MONKEY: "m", REDIS_URL: "redis://localhost:6379", DATABASE_URL: "postgres://me:pass@db/x", HTTP_PROXY: "http://office:8080", Https_Proxy: "http://office:8080", ...Object.fromEntries(out.map((k) => [k, "x"])) }, path.join(at, "env"));
    all("1.65 the runs' environment", { kept: e.PATH === "p" && e.PWD === "/here" && e.TEST_DB_PASSWORD === "t" && e.MONKEY === "m" && !!e.REDIS_URL, gone: [...out, "DATABASE_URL"].every((k) => !(k in e)), home: e.HOME.startsWith(path.join(at, "env")) && e.TMPDIR.startsWith(path.join(at, "env")), proxy: e.https_proxy === "http://127.0.0.1:9" && !js(e).includes("office") });
  }

  { // the copy: what git knows, never what it ignores; packages as links, that a removal never follows
    const p = path.join(at, "project"), work = path.join(at, "copy-work");
    const put = (f, s) => { fs.mkdirSync(path.dirname(path.join(p, f)), { recursive: true }); fs.writeFileSync(path.join(p, f), s); };
    put("package.json", "{}"); put("src/a.js", "1"); put(".gitignore", ".env\nnode_modules\nlocal.php\n"); put(".env", "KEY=1"); put("local.php", "x"); put(".specs/a/tasks.md", "x"); put("node_modules/pkg/index.js", "mine"); put("node_modules/@s/pkg/index.js", "mine");
    cp.execFileSync("git", ["init", "-q"], { cwd: p });
    const c = C.makeCopy({ src: p, work, extra: ["local.php"] }), has = (f) => fs.existsSync(path.join(c.dir, f));
    const k = C.keeper(c.dir, c.files, path.join(work, "spare"));
    fs.writeFileSync(path.join(c.dir, "src/a.js"), "changed by a test");
    const back = k.restore();
    all("1.65 the copy: tracked and new files, --with's, linked packages; never a .env nor .specs/; a file a run changed is put back", {
      in: has("src/a.js") && has("local.php") && has("node_modules/pkg/index.js") && has("node_modules/@s/pkg/index.js"), out: !has(".env") && !has(".specs"), links: c.links.length === 2,
      back: js(back) === js(["src/a.js"]) && fs.readFileSync(path.join(c.dir, "src/a.js"), "utf8") === "1",
    });
    C.removeTree(work);
    { // PHP: nothing is a link, for its fence can't tell reading from writing
      const site = path.join(at, "site"), plugin = path.join(site, "wp-content/plugins/mine"), w = path.join(at, "site-work"), own = path.join(at, "kept-elsewhere");
      const set = (f, s) => { fs.mkdirSync(path.dirname(path.join(site, f)), { recursive: true }); fs.writeFileSync(path.join(site, f), s); };
      set("wp-load.php", "<?php"); set("wp-config.php", "<?php // the site's"); set("wp-includes/a.php", "x"); set("wp-admin/a.php", "x"); set("wp-content/plugins/other/other.php", "x"); set("wp-content/plugins/other/node_modules/p/i.js", "x");
      set("wp-content/themes/t/style.css", "x"); set("wp-content/uploads/a.pdf", "x"); set("wp-content/plugins/mine/mine.php", "<?php"); set("wp-content/plugins/mine/composer.json", "{}"); set("wp-content/plugins/mine/.gitignore", "vendor"); set("wp-content/plugins/mine/vendor/v/v.php", "x");
      fs.mkdirSync(own, { recursive: true });
      fs.writeFileSync(path.join(own, "e.php"), "x");
      fs.symlinkSync(own, path.join(plugin, "vendor/linked"), "junction");
      fs.symlinkSync(plugin, path.join(plugin, "vendor/round"), "junction");
      cp.execFileSync("git", ["init", "-q"], { cwd: plugin });
      const s = C.makeCopy({ src: plugin, work: w, php: true }), here = (f) => fs.existsSync(path.join(w, "site", f));
      const links = fs.readdirSync(w, { recursive: true, withFileTypes: true }).filter((e) => e.isSymbolicLink()).map((e) => e.name);
      all("1.65 the copy for PHPUnit: the WordPress around a plugin and its packages are copied, never linked; not the site's configuration, uploads or node_modules (" + js(links) + ")", {
        links: links.length === 0 && s.links.length === 0, site: ["wp-load.php", "wp-includes/a.php", "wp-admin/a.php", "wp-content/plugins/other/other.php", "wp-content/themes/t/style.css", "wp-content/plugins/mine/vendor/v/v.php", "wp-content/plugins/mine/vendor/linked/e.php"].every(here),
        not: ["wp-config.php", "wp-content/uploads/a.pdf", "wp-content/plugins/other/node_modules", "wp-content/plugins/mine/vendor/round"].every((f) => !here(f)),
      });
    }
    all("1.65 the copy's removal never follows a link into the user's packages", { gone: !fs.existsSync(work), mine: ["pkg", "@s/pkg"].every((d) => fs.readFileSync(path.join(p, "node_modules", d, "index.js"), "utf8") === "mine") });

    const run = (...a) => spawnIn(["test-review", ...a, "--project", p], { cwd: p }), code = (r) => { try { return JSON.parse(r.stdout).code; } catch { return null; } };
    const bare = path.join(tmp, "no-git"); // (a repository above it would answer for it: the tests' own folder has none)
    fs.mkdirSync(bare, { recursive: true });
    put("node_modules/jest/package.json", "{}"); put("node_modules/vitest/package.json", "{}");
    const none = run("--json"), withs = [], W = require(path.join(D, "../test-review.js")).withFiles;
    put("dist/a.js", "1"); put("dist/b/c.json", "1"); put("dist/node_modules/x/i.js", "1"); put("..keep", "1");
    put("package.json", js({ devDependencies: { jest: "1", vitest: "1" } }));
    for (const f of ["../../secret.txt", "no-such.php"]) { const r = await runAsync(["test-review", "--suite", "jest", "--with", f, "--json", "--project", p]); try { withs.push(JSON.parse(r.stdout).code); } catch { withs.push(r.out); } }
    all("1.65 dev-spec test-review: what it can't start is refused with its reason, in the asked language", {
      noSuite: none.status === 1 && code(none) === "no-suite", which: code(run("--json")) === "which-suite" && js(JSON.parse(run("--json").stdout).suites) === js(["vitest", "jest"]),
      bad: code(run("--suite", "x", "--json")) === "bad-suite", md: code(run("--out", "x.html", "--json")) === "not-md", usage: run("extra").status === 2 || run("extra").status === 1,
      pt: /Este projeto tem 2 conjuntos de testes/.test(run("--lang", "pt").stderr), clear: JSON.parse(run("--clear", "--json").stdout).ok === true,
      with: js(withs) === js(["bad-with", "bad-with"]), folder: js(W(p, "dist").sort()) === js(["dist/a.js", "dist/b/c.json"]) && js(W(p, "..keep")) === js(["..keep"]) && W(p, ".") === null && W(p, "..") === null, mine: code(run("--suite", "jest", "--out", "src/../.specs/a/tasks.md", "--json")) === "not-ours",
    });
  }

  { // Rust by its text
    let id = 0;
    const src = `use std::fs;\nfn a(x: u32) -> bool { if x > 3 && x < 9 { return true; } false }\nfn b() -> Result<Option<String>, E> { fs::remove_dir_all("x")?; Ok(None) }\nfn c() -> PathBuf { PathBuf::new() }\nfn d() { let s = "fn e() {"; /* if y { */ }\n#[cfg(test)]\nmod tests { #[test]\nfn t() { if true {} } }\n`;
    const r = RS.markRust(src, () => ++id);
    all("1.65 marks, Rust: each function answers nothing and something else, a path never; the condition turned round; removals through the fence; tests, strings and comments untouched", {
      kinds: js(r.places.map((p) => p.kind + " " + p.name + ":" + p.line)) === js(["fn a:2", "answer a:2", "fn b:3", "answer b:3", "seen c:4", "fn d:5", "if a:2"]),
      named: (() => { // a function of std::fs by any name it is given; what goes out its own way
        const t = RS.markRust("use std::{fs::{self as files, remove_file as rm}, io};\nuse std::fs::File as F;\nfn a() { rm(p); files::write(p, x); F::create(p); y.rm(p); }\nfn b() { l.map(rm); }\nfn c() { TcpStream::connect(h); }\n", () => ++id).text.split("\n");
        return t[2].includes("crate::__dsp_fence::remove_file(p); crate::__dsp_fence::write(p, x); crate::__dsp_fence::create(p); y.rm(p)") && !t[2].includes("opens()") && t[3].includes("opens()") && t[4].includes("opens()") && t[0].endsWith("remove_file as rm}, io};");
      })(),
      answers: r.text.includes("{return false;}") && r.text.includes("{return true;}") && r.text.includes("{return Ok(None);}") && r.text.includes('{return Ok(Some(String::from("~")));}'),
      cond: /if crate::__dsp\(7\)!=\( ?x > 3 && x < 9 ?\) \{/.test(r.text), fence: r.text.includes('crate::__dsp_fence::remove_dir_all("x")'), tests: r.text.endsWith(src.slice(src.indexOf("#[cfg(test)]"))), lines: r.text.split("\n").length === src.split("\n").length,
    });
    const W = require(path.join(D, "rust-ways.js")), wrong = require("./tests/test-review-rust-shapes.js").filter(([, files, want]) => {
      const text = RS.markRust(files[files.length - 1], () => ++id, W.worldOf(files.map(RS.maskRust))).text, own = text.slice(text.search(/fn f[(<]/));
      return want !== (own.includes("__dsp_fence::opens") ? "opens" : own.includes("__dsp_fence::") ? "fence" : "free");
    }).map(([what]) => what);
    eq(wrong, [], "1.65 marks, Rust: whatever name std's functions go by — an alias, a re-export, a macro, another crate, a function of another language — the call is fenced or its tests are not judged; an own method, enum or function of that name is free");
    eq(["()", "u8", "Result<bool, E>", "Vec<u8>", "&'a str", "(bool, u8)", "PathBuf", "Result<PathBuf, E>"].map((t) => [RS.emptyOf(t), RS.otherOf(t)]),
      [["()", null], ["0", "1"], ["Ok(false)", "Ok(true)"], ["Vec::new()", "vec![1]"], ['""', '"~"'], ["(false, 0,)", null], [null, null], [null, null]], "1.65 marks, Rust: a return type's empty answer and its other one");
  }

  { // a test about something that is in no function: a table, a constant, a field — no function broken says a thing of it
    const known = new Set(["label", "Limits", "ok", "open"]), own = (from) => from[0] === ".", reads = (s) => L.importsValue(s, known, own);
    eq(["import { TEXTS, label } from './t';", "import { label as l } from './t';\nl('a');", "import * as t from './t';\nt.label('a');", "import * as t from './t';\nexpect(t.TEXTS.a)", "import Limits from './l';\nexpect(Limits.most)", "import { Limits } from './l';\nnew Limits().ok(3);",
      "import type { Row } from './t';\nimport { render } from 'lib';", "import x from './t.json';", "const { TEXTS } = require('./t');", "const { label } = await import('./t');"].map(reads), [true, false, true, true, true, false, false, true, true, false], "1.65 a silent test whose file takes more than functions from the project is to read, never to go: JS");
    eq(["$this->assertSame(3, Plan::MAX);", "$this->assertSame(3, Plan::$max);", "$this->assertSame(3, $plan->max);", "$this->assertSame(3, $plan->max());", "$this->assertTrue($this->plan->ok());", "$this->assertSame(json_encode(f(), JSON_THROW_ON_ERROR) . PHP_EOL, g());", "assert_eq!(3, MAX_ROWS);", "assert_eq!(3, plan.max);", "assert_eq!(3, plan.max());", "assert_eq!(3, max::rows());"].map((s) => L.RE_VALUE_READ.test(s)),
      [true, true, true, false, false, false, true, true, false, false], "1.65 … PHP and Rust: a constant, a static, another object's property");
    const two = ["describe('shop', () => {", "  describe('in the morning', () => {", "    beforeEach(() => { clock(10); });", "    it('is open', () => { expect(open()).toBe(true); });", "    it('is open again', () => { expect(open()).toBe(true); });", "  });", "  describe('after lunch', () => {", "    beforeEach(() => { clock(15); });", "    it('is open', () => { expect(open()).toBe(true); });", "  });", "});"], bare = two.filter((l) => !/before/.test(l));
    eq([L.sameSetUp(two, 4, two, 5), L.sameSetUp(two, 4, two, 9), L.sameSetUp(bare, 3, bare, 7), L.sameSetUp(two, 4, two.slice(), 4), L.sameSetUp(["it('a', () => {});"], 1, ["it('b', () => {});"], 1)], [true, false, true, false, true], "1.65 two tests written the same under two hooks — a clock at ten, a clock at three — are never \"may be merged\"");
  }

  { // why a silent test may still have a point
    const bodies = {
      absent: ["it('no price for a guest', () => {\n  render();\n  expect(screen.queryByText('9')).not.toBeInTheDocument();\n});\nit('next', () => { expect(a).toBe(3); });", "public function test_x(): void {\n  $this->assertNull(f('')['a']);\n  $this->assertStringNotContainsString('b', g());\n}", "fn x() {\n  assert!(!f());\n}", "test('empty', () => { expect(f([])).toEqual([]); });", "it('nothing left', () => {\n  expect(\n    names(a, b),\n  ).toEqual([],);\n  expect.soft(g()).not.toBe(1);\n});", "test('none', () => { assert.equal(f(1).length, 0); assert.ok(!g()); });"],
      loop: ["function test_each(): void {\n  foreach (all() as $g) {\n    $this->assertNotEmpty($g['title']);\n  }\n}", "it('every one', () => {\n  for (const x of list()) {\n    expect(x.id).toBeTruthy();\n  }\n});"],
      bare: ["it('runs', () => { f(); });", "function test_z(): void {\n  $this->expectNotToPerformAssertions();\n  f();\n}", "it('says why', () => {\n  // expect(f()).toBe(3)\n  f();\n});"],
      silent: ["it('one', () => {\n  expect(f()).toBe(3);\n  expect(g()).toBeNull();\n});", "function test_y(): void {\n  $this->assertSame(1, 1);\n  foreach (all() as $g) { $this->assertTrue($g); }\n}"],
    };
    eq(Object.entries(bodies).map(([k, l]) => l.map((b) => L.pointOf(b.split("\n"), b ? 1 : 0))), Object.entries(bodies).map(([k, l]) => l.map(() => k)), "1.65 a silent test that only asks for an absence, or asks inside a loop, is told from one that asks nothing");
  }

  { // one test twice, with other values: a table; two that only go the same way: two tests
    const two = (a, b) => L.alike(a.split("\n"), 1, b.split("\n"), 1);
    const same = [
      ["it('a', () => {\n  expect(f('x', 1)).toBe(true);\n});", "it(`b`, () => {\n  // the other one\n  expect(f(null, -2.5)).toBe(false,);\n});\n// a helper\nfunction h() {}"],
      ["public function test_a(): void\n{\n    $this->assertSame('x', f(['k' => 1]));\n}\n}", "public function test_b(): void\n{\n    /* why */\n    $this->assertSame(\"y // no comment\", f(['z' => null]));\n}\n\nprivate function more() { return 3; }"],
      ["fn a() {\n    assert_eq!(f(1), 2);\n}", "fn b() { assert_eq!(f(30), 40); }"],
    ];
    const other = [
      ["it('a', () => {\n  expect(f(1)).toBe(2);\n});", "it('b', () => {\n  expect(f(1)).toBe(2);\n  expect(f(2)).toBe(2);\n});"],
      ["function test_a(): void {\n  $this->assertSame(1, f('a'));\n}", "function test_b(): void {\n  $this->assertSame(1, g('a'));\n}"],
      ["function test_a(): void {\n  $this->assertTrue(f('a'));\n}", "function test_b(): void {\n  $this->assertFalse(f('b'));\n}"],
    ];
    all("1.65 two tests are one with a table only when they read the same but for their names, comments and values", {
      same: same.every(([a, b]) => two(a, b) && two(b, a)), other: other.every(([a, b]) => !two(a, b)), unknown: !L.alike([""], 0, [""], 0),
    });
  }

  { // the lists: who may go, what is said to protect something, two rows of one table
    const src = path.join(at, "lists");
    fs.mkdirSync(path.join(src, "t"), { recursive: true });
    fs.writeFileSync(path.join(src, "t/a.test.js"), ["it('plain', () => { expect(1).toBe(1); })", "it('refuses a wrong password', …)", "it('one', …)", "it('two', …)", "it.each([1, 2])('row %i', …)", "it('reads', () => readFileSync('x'))", "it('other', …)", "it('apart', () => { f(); expect(g()).toBe(1); })", "it('no banner', () => { expect(f()).toBeNull(); })", "it('next', …)"].join("\n"));
    const places = new Map([[1, { id: 1, kind: "fn", file: "s.js", line: 3, name: "f" }], [2, { id: 2, kind: "file", file: "s.js", line: 1, name: "" }], ...Array.from({ length: 14 }, (_, i) => [10 + i, { id: 10 + i, kind: "fn", file: "s.js", line: 9, name: "g" + i }])]);
    const V = { plain: "silent", "refuses a wrong password": "silent", one: "repeated", two: "notices", "row 1": "repeated", "row 2": "repeated", reads: "no-code", fenced: "keeps", other: "keeps", "no banner": "silent", apart: "repeated", "P::test_x#one": "repeated", "P::test_x#two": "repeated" };
    const key = (n) => "t/a.test.js\t" + n, tests = Object.keys(V).map(key);
    const review = { green: new Map(tests.map((t) => [t, new Set([1])])), missed: () => [], verdict: (t) => ({ verdict: V[t.split("\t")[1]], tried: 24, runs: 30, noticed: 3, missed: [], by: key({ one: "two", "row 1": "row 2", "row 2": "row 1", "P::test_x#one": "P::test_x#two", "P::test_x#two": "P::test_x#one" }[t.split("\t")[1]] || "two") }) };
    const l = L.listsOf({ src, folder: ".", green: tests, status: new Map(tests.map((t) => [t, "passed"])), again: new Map(), fenced: new Map([[key("fenced"), "start git"]]), covers: new Map(tests.map((t, i) => [t, new Set([2, 10 + i])])), places, setup: new Set(), common: new Set(), unread: [], review, fileOf: (t) => t.split("\t")[0] });
    const names = (x) => x.map((e) => e.name + ":" + e.line);
    all("1.65 the lists: silent may go, unless its name says it protects something (then: to strengthen); no code of the project: to read; the fenced: not judged (" + js([names(l.remove), names(l.merge), names(l.strengthen), names(l.look)]) + ")", {
      remove: js(names(l.remove)) === js(["plain:1"]), protects: js(l.strengthen.map((e) => [e.name, e.protects || null])) === js([["refuses a wrong password", ["security"]], ["no banner", null]]) && js(l.strengthen.map((e) => e.why)) === js(["bare", "absent"]), look: js(l.look.map((e) => [e.name, e.why])) === js([["reads", "text"]]), outside: js(l.unknown.outside.map((e) => e.what)) === js(["start git"]),
      merge: js(names(l.merge)) === js(["one:3"]), near: js(names(l.near)) === js(["apart:8"]),
    });
    { // any doubt takes a test out of "may go": each of these is as silent as "plain"
      const file = "describe('for a member', () => {\n  it('shows the buttons', () => {\n    expect(2).toBe(2);\n  });\n});\ndescribe('for a visitor', () => {\n  it('shows the buttons', () => {\n    expect(3).toBe(3);\n  });\n  it('shows the menu', () => { expect(4).toBe(4); });\n  it.each([1])('shows page %i', () => { expect(5).toBe(5); });\n});\n";
      fs.writeFileSync(path.join(src, "t/b.test.js"), file);
      fs.writeFileSync(path.join(src, "t/c.test.js"), "afterEach(clear);\nit('every text is there', () => { expect(missing).toEqual([1]); });\n");
      const say = (names, more, f = "t/b.test.js") => {
        const ts = names.map((n) => f + "\t" + n), o = { covers: new Map(ts.map((t, i) => [t, new Set([10 + i])])), setup: new Set(), common: new Set(), unread: [], seen: false, ...more };
        const x = L.listsOf({ src, folder: ".", green: ts, status: new Map(ts.map((t) => [t, "passed"])), again: new Map(), fenced: new Map(), places, fileOf: (t) => t.split("\t")[0], ...o,
          review: { green: new Map(ts.map((t) => [t, new Set([1])])), missed: () => [], verdict: () => ({ verdict: "silent", tried: 24, runs: 30, noticed: 0, missed: [], seen: o.seen }) } });
        return { go: x.remove.map((e) => e.line), look: x.look.map((e) => e.why), unknown: Object.keys(x.unknown) };
      };
      const two = ["for a member shows the buttons", "for a visitor shows the buttons"], hook = { covers: new Map([...two.map((n) => ["t/b.test.js\t" + n, new Set([10])])]) };
      const got = {
        lines: say([two[1], two[0], "for a visitor shows page 1"]), setup: say(two, { setup: new Set(["t/b.test.js"]) }), seen: say(two, { seen: true }), unread: say(two, { unread: ["big.js"] }),
        shared: say(two, hook), hooks: say(["every text is there"], {}, "t/c.test.js"), lost: say(["shows the buttons", "a name made while running"]),
      };
      eq(got, {
        lines: { go: [7, 2, 11], look: [], unknown: [] }, setup: { go: [], look: [], unknown: ["setup"] }, seen: { go: [], look: [], unknown: ["few"] }, unread: { go: [], look: [], unknown: ["unread"] },
        shared: { go: [], look: ["shared", "shared"], unknown: [] }, hooks: { go: [], look: ["shared"], unknown: [] }, lost: { go: [], look: [], unknown: ["unfound"] },
      }, "1.65 the lists: a silent test may go only when nothing leaves a doubt — a setup, a function with no other answer, a file not read, a hook's own code, a place that is not found; two of one name are told apart by their groups");
    }
    const noCode = (f, s) => {
      fs.writeFileSync(path.join(src, "t", f), s);
      const t = "t/" + f + "\ta";
      return L.listsOf({ src, folder: ".", green: [t], status: new Map([[t, "passed"]]), again: new Map(), fenced: new Map(), places, fileOf: (k) => k.split("\t")[0], covers: new Map([[t, new Set()]]), setup: new Set(), common: new Set(), unread: [],
        review: { green: new Map(), missed: () => [], verdict: () => ({ verdict: "no-code" }) } }).look[0].why;
    };
    eq([noCode("a.rs", "use my_crate::Info;\n#[test]\nfn a() {\n    assert_eq!(read().motor, 3);\n}\n"), noCode("b.rs", "use my_crate::Info;\n#[test]\nfn a() {\n    assert!(true);\n}\n"), noCode("c.test.js", "import { TABLE } from '../s';\nit('a', () => { expect(TABLE.x).toBe(1); });\n"), noCode("d.test.js", "import fs from 'fs';\nit('a', () => { expect(fs.existsSync('x')).toBe(true); });\n")],
      ["constant", "own", "constant", "own"], "1.65 the lists: a test that runs no function compares a value the code declares, or it is not said what it checks");
    const lanes = (database) => require(path.join(D, "runners.js")).runnerOf("phpunit", { dir: src, pkg: ".", work: src, src, jobs: 6, jobsGiven: true, args: [], env: {}, real: new Map(), notes: { database }, say() {} }).lanes();
    eq([lanes(true), lanes(false)], [1, 6], "1.65 PHPUnit on a database: one run at a time, whatever --jobs says (two wait for each other's locks)");
    const cargo = require(path.join(D, "runners.js")).runnerOf("cargo", { dir: src, pkg: ".", work: src, src, jobs: 1, args: [], env: {}, real: new Map(), notes: {}, say() {} });
    eq([cargo.old("error[E0658]: use of unstable library feature 'absolute_path'"), cargo.old("error[E0425]: cannot find value `x` in this scope")], [true, false], "1.65 cargo: a Rust older than the probe's is told from marks that broke the crate");
    const RP = require(path.join(D, "report.js")), I = require(path.join(__dirname, "..", "mcp", "lib", "i18n.js"));
    const r = { suite: { folder: ".", runner: "jest" }, tests: { all: 9, green: 9, judged: 8, red: 0 }, done: false, probes: 40, functions: [{ file: "s.js", line: 3, name: "f", tests: 2 }], unread: ["big.js"], ...l };
    for (const lang of ["en", "pt", "es"]) {
      const T = I.msg(lang).testReview, md = RP.reportMd(r, T, "shop"), said = RP.printed(r, T, "shop");
      all("1.65 the report, " + lang + ": every list with its heading, each entry its reason, and that nothing was deleted", {
        heads: RP.LISTS.every((k) => md.includes(`## ${T.lists[k]} (`)), nothing: md.includes(T.nothing) && said.endsWith(T.nothing), why: md.includes(T.why.silent) && md.includes(T.why.text), protects: said.includes(T.protectsLine([T.protects.security])), partial: md.includes(T.partial(40)), near: md.includes(T.near(1)), unread: md.includes("big.js") && said.includes("big.js"), ours: md.startsWith(RP.MARK), files: /: `[^`]+` \(\d+\)/.test(md.slice(md.indexOf(T.lists.unknown))),
        small: ((l) => { const x = RP.reportMd({ ...r, functions: l }, T, "s"), y = RP.printed({ ...r, functions: l }, T, "s"); return x.includes("- 4, 9 · " + T.inner("Page", 2) + " — " + T.ranBy(3)) && x.includes("- 7 · " + T.inner("", 1)) && x.includes("(4)") && y.indexOf("    named — ") > 0 && y.indexOf("    named — ") < y.indexOf(T.inner("Page", 2)); })([{ kind: "inner", name: "Page", line: 4, tests: 1 }, { kind: "inner", name: "Page", line: 9, tests: 3 }, { kind: "inner", name: "", line: 7, tests: 1 }, { kind: "fn", name: "named", line: 20, tests: 1 }].map((e) => ({ file: "a.tsx", ...e }))),
        short: RP.reportMd({ ...r, remove: [{ file: "a.php", name: "A\\B\\CTest::testX", why: "silent" }] }, T, "s").includes("- testX — "), whole: !/undefined|\[object/.test(md + said),
      });
    }
  }
};
