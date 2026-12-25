"use strict";
// dev-spec test-review (1.65), the parts that need no other tool: the planner against an independent oracle, the fence, the copy and its links,
// the marks of a Rust file, the lists, the report, the command's refusals. What runs a real suite: 15-quality-test-review-runs.js.

const cp = require("child_process");
const fs = require("fs");
const path = require("path");

// Loaded in a process of its own (the probe patches fs for good): every way out while a test runs, and what stays possible.
const WAYS = `
const fs = require("fs"), path = require("path"), cp = require("child_process"), W = process.env.DEV_SPEC_PROBE_ROOT, O = process.env.FX_OUT, r = {};
globalThis.__vitest_worker__ = { filepath: path.resolve("x.test.js"), current: { type: "test", name: "a test", suite: { name: "s", type: "suite" } } };
const t = (k, f) => { try { f(); r[k] = "done"; } catch (e) { r[k] = e.code || e.message; } };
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
(async () => {
  for (const [k, f] of [["promise write", () => fs.promises.writeFile(path.join(O, "d.txt"), "x")], ["promisified exec", () => require("util").promisify(cp.exec)("node -v")]]) { try { await f(); r[k] = "done"; } catch (e) { r[k] = e.code || e.message; } }
  await new Promise((ok) => { const s = require("net").connect({ host: "192.0.2.1", port: 80 }); s.on("error", (e) => { r["another machine"] = e.code; ok(); }); s.on("connect", ok); });
  const m = await import("node:fs");
  t("import { rmSync }", () => m.rmSync(O, { recursive: true }));
  globalThis.__vitest_worker__.current = null;
  t("in: a program outside a test", () => cp.spawnSync(process.execPath, ["-v"]));
  console.log(JSON.stringify({ r, left: fs.readdirSync(O) }));
})();
`;

exports.run = async ({ all, eq, spawnIn, tmp, require, __dirname }) => {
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
      const r = new Review(tests, covers, places, { want: 4, ways });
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
        for (const p of plans) r.record(p, new Map([...p].filter(() => rnd(40)).map(([t, id]) => [t, id === ALL ? whole.get(t) : sees.get(t).has(id)]))); // one in forty is lost
      }
      const missers = (id) => tests.every((u) => !covers.get(u).has(id) || !sees.get(u).has(id));
      for (const t of tests) {
        const v = r.verdict(t), s = sees.get(t), can = [...covers.get(t)].filter((id) => B.includes(places.get(id).kind)), green = [...r.green.get(t)].filter((id) => places.get(id).kind !== "value");
        seen[v.verdict] = (seen[v.verdict] || 0) + 1;
        if ((v.verdict === "no-code") !== [...covers.get(t)].every((id) => places.get(id).kind === "file")) wrong("no-code " + t);
        if (v.verdict === "silent" && (whole.get(t) || green.length < Math.min(24, can.length) || green.some((id) => s.has(id)) || !v.missed.every(missers))) wrong("silent " + t);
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
    all("1.65 the fence: while a test runs nothing outside is written or removed (a link, `..`, a promise, an import too), no program, no other machine; inside, and outside a test, all works (" + js({ open, shut }) + (p.stderr || "").slice(0, 200) + ")", {
      ways: Object.keys(got.r).length >= 14, open: open.length === 0, shut: shut.length === 0, kept: js(got.left) === js(["keep.txt"]) && fs.readFileSync(path.join(out, "keep.txt"), "utf8") === "mine",
    });
    const told = [];
    R.readHits(work, { place() {}, fence: (k, what) => told.push([R.splitKey(k)[1], what]) });
    all("1.65 the fence writes down which test it refused, and what", { all: told.length >= 12 && told.every(([n]) => n === "s a test"), what: told.some(([, w]) => w.startsWith("start ")) && told.some(([, w]) => w.startsWith("connect to 192.0.2.1")) });
  }

  { // the environment: no secret, a home of its own, no way out
    const e = R.reviewEnv({ PATH: "p", API_TOKEN: "x", DB_PASSWORD: "x", TEST_DB_PASSWORD: "t", SECRET: "x", MONKEY: "m", AWS_SECRET_ACCESS_KEY: "x", SSH_AUTH_SOCK: "s" }, path.join(at, "env"));
    all("1.65 the runs' environment", { kept: e.PATH === "p" && e.TEST_DB_PASSWORD === "t" && e.MONKEY === "m", gone: ["API_TOKEN", "DB_PASSWORD", "SECRET", "AWS_SECRET_ACCESS_KEY", "SSH_AUTH_SOCK"].every((k) => !(k in e)), home: e.HOME.startsWith(path.join(at, "env")) && e.TMPDIR.startsWith(path.join(at, "env")), proxy: e.https_proxy === "http://127.0.0.1:9" });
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
    all("1.65 the copy's removal never follows a link into the user's packages", { gone: !fs.existsSync(work), mine: ["pkg", "@s/pkg"].every((d) => fs.readFileSync(path.join(p, "node_modules", d, "index.js"), "utf8") === "mine") });

    const run = (...a) => spawnIn(["test-review", ...a, "--project", p], { cwd: p }), code = (r) => { try { return JSON.parse(r.stdout).code; } catch { return null; } };
    const bare = path.join(tmp, "no-git"); // (a repository above it would answer for it: the tests' own folder has none)
    fs.mkdirSync(bare, { recursive: true });
    put("node_modules/jest/package.json", "{}"); put("node_modules/vitest/package.json", "{}");
    const none = run("--json");
    put("package.json", js({ devDependencies: { jest: "1", vitest: "1" } }));
    all("1.65 dev-spec test-review: what it can't start is refused with its reason, in the asked language", {
      noSuite: none.status === 1 && code(none) === "no-suite", which: code(run("--json")) === "which-suite" && js(JSON.parse(run("--json").stdout).suites) === js(["vitest", "jest"]),
      bad: code(run("--suite", "x", "--json")) === "bad-suite", md: code(run("--out", "x.html", "--json")) === "not-md", usage: run("extra").status === 2 || run("extra").status === 1,
      pt: /Este projeto tem 2 conjuntos de testes/.test(run("--lang", "pt").stderr), clear: JSON.parse(run("--clear", "--json").stdout).ok === true,
    });
  }

  { // Rust by its text
    let id = 0;
    const src = `use std::fs;\nfn a(x: u32) -> bool { if x > 3 && x < 9 { return true; } false }\nfn b() -> Result<Option<String>, E> { fs::remove_dir_all("x")?; Ok(None) }\nfn c() -> PathBuf { PathBuf::new() }\nfn d() { let s = "fn e() {"; /* if y { */ }\n#[cfg(test)]\nmod tests { #[test]\nfn t() { if true {} } }\n`;
    const r = RS.markRust(src, () => ++id);
    all("1.65 marks, Rust: each function answers nothing and something else, a path never; the condition turned round; removals through the fence; tests, strings and comments untouched", {
      kinds: js(r.places.map((p) => p.kind + " " + p.name + ":" + p.line)) === js(["fn a:2", "answer a:2", "fn b:3", "answer b:3", "seen c:4", "fn d:5", "if a:2"]),
      answers: r.text.includes("{return false;}") && r.text.includes("{return true;}") && r.text.includes("{return Ok(None);}") && r.text.includes('{return Ok(Some(String::from("~")));}'),
      cond: /if crate::__dsp\(7\)!=\( ?x > 3 && x < 9 ?\) \{/.test(r.text), fence: r.text.includes('crate::__dsp_fence::remove_dir_all("x")'), tests: r.text.endsWith(src.slice(src.indexOf("#[cfg(test)]"))), lines: r.text.split("\n").length === src.split("\n").length,
    });
    eq(["()", "u8", "Result<bool, E>", "Vec<u8>", "&'a str", "(bool, u8)", "PathBuf", "Result<PathBuf, E>"].map((t) => [RS.emptyOf(t), RS.otherOf(t)]),
      [["()", null], ["0", "1"], ["Ok(false)", "Ok(true)"], ["Vec::new()", "vec![1]"], ['""', '"~"'], ["(false, 0,)", null], [null, null], [null, null]], "1.65 marks, Rust: a return type's empty answer and its other one");
  }

  { // why a silent test may still have a point
    const bodies = {
      absent: ["it('no price for a guest', () => {\n  render();\n  expect(screen.queryByText('9')).not.toBeInTheDocument();\n});\nit('next', () => { expect(a).toBe(3); });", "public function test_x(): void {\n  $this->assertNull(f('')['a']);\n  $this->assertStringNotContainsString('b', g());\n}", "fn x() {\n  assert!(!f());\n}", "test('empty', () => { expect(f([])).toEqual([]); });"],
      loop: ["function test_each(): void {\n  foreach (all() as $g) {\n    $this->assertNotEmpty($g['title']);\n  }\n}", "it('every one', () => {\n  for (const x of list()) {\n    expect(x.id).toBeTruthy();\n  }\n});"],
      silent: ["it('runs', () => { f(); });", "it('one', () => {\n  expect(f()).toBe(3);\n  expect(g()).toBeNull();\n});", "function test_y(): void {\n  $this->assertSame(1, 1);\n  foreach (all() as $g) { $this->assertTrue($g); }\n}", ""],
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
    fs.writeFileSync(path.join(src, "t/a.test.js"), ["it('plain', …)", "it('refuses a wrong password', …)", "it('one', …)", "it('two', …)", "it.each([1, 2])('row %i', …)", "it('reads', () => readFileSync('x'))", "it('other', …)", "it('apart', () => { f(); expect(g()).toBe(1); })", "it('no banner', () => { expect(f()).toBeNull(); })", "it('next', …)"].join("\n"));
    const places = new Map([[1, { id: 1, kind: "fn", file: "s.js", line: 3, name: "f" }], [2, { id: 2, kind: "file", file: "s.js", line: 1, name: "" }]]);
    const V = { plain: "silent", "refuses a wrong password": "silent", one: "repeated", two: "notices", "row 1": "repeated", "row 2": "repeated", reads: "no-code", fenced: "keeps", other: "keeps", "no banner": "silent", apart: "repeated", "P::test_x#one": "repeated", "P::test_x#two": "repeated" };
    const key = (n) => "t/a.test.js\t" + n, tests = Object.keys(V).map(key);
    const review = { green: new Map(tests.map((t) => [t, new Set([1])])), missed: () => [], verdict: (t) => ({ verdict: V[t.split("\t")[1]], tried: 24, runs: 30, noticed: 3, missed: [], by: key({ one: "two", "row 1": "row 2", "row 2": "row 1", "P::test_x#one": "P::test_x#two", "P::test_x#two": "P::test_x#one" }[t.split("\t")[1]] || "two") }) };
    const l = L.listsOf({ src, folder: ".", green: tests, status: new Map(tests.map((t) => [t, "passed"])), again: new Map(), fenced: new Map([[key("fenced"), "start git"]]), covers: new Map(tests.map((t) => [t, new Set([2])])), places, setup: {}, review, fileOf: (t) => t.split("\t")[0] });
    const names = (x) => x.map((e) => e.name + ":" + e.line);
    all("1.65 the lists: silent may go, unless its name says it protects something (then: to strengthen); no code of the project: to read; the fenced: not judged (" + js([names(l.remove), names(l.merge), names(l.strengthen), names(l.look)]) + ")", {
      remove: js(names(l.remove)) === js(["plain:1"]), protects: js(l.strengthen.map((e) => [e.name, e.protects || null])) === js([["no banner", null], ["refuses a wrong password", ["security"]]]) && l.strengthen[0].why === "absent", look: js(l.look.map((e) => [e.name, e.why])) === js([["reads", "text"]]), outside: js(l.unknown.outside.map((e) => e.what)) === js(["start git"]),
      merge: js(names(l.merge)) === js(["one:3"]), near: js(names(l.near)) === js(["apart:8"]),
    });
    const RP = require(path.join(D, "report.js")), I = require(path.join(__dirname, "..", "mcp", "lib", "i18n.js"));
    const r = { suite: { folder: ".", runner: "jest" }, tests: { all: 9, green: 9, judged: 8, red: 0 }, done: false, probes: 40, functions: [{ file: "s.js", line: 3, name: "f", tests: 2 }], ...l };
    for (const lang of ["en", "pt", "es"]) {
      const T = I.msg(lang).testReview, md = RP.reportMd(r, T, "shop"), said = RP.printed(r, T, "shop");
      all("1.65 the report, " + lang + ": every list with its heading, each entry its reason, and that nothing was deleted", {
        heads: RP.LISTS.every((k) => md.includes(`## ${T.lists[k]} (`)), nothing: md.includes(T.nothing) && said.endsWith(T.nothing), why: md.includes(T.why.silent) && md.includes(T.why.text), protects: said.includes(T.protectsLine([T.protects.security])), partial: md.includes(T.partial(40)), near: md.includes(T.near(1)), whole: !/undefined|\[object/.test(md + said),
      });
    }
  }
};
