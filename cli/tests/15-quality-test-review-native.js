"use strict";
// dev-spec test-review (1.65) with PHPUnit and cargo, the marks of a PHP file, and the command end to end: each part skipped without its tool (test-review-kit.js).

const cp = require("child_process");
const fs = require("fs");
const path = require("path");

exports.run = async (T) => {
  const { all, skip, runAsync, require, __dirname } = T, js = JSON.stringify, D = path.join(__dirname, "test-review");
  const { at, tools, tool, works, shop, judge, plain, PHP, RUST } = require("./tests/test-review-kit.js")(T);
  const ven = tool("vendor"), jobs = [];
  const php = works("php -r \"echo PHP_VERSION_ID >= 80200 ? 'yes' : '';\"");
  if (!php || !ven) skip("1.65 test review: the PHPUnit run: " + (php ? "no PHPUnit in " + tools : "no PHP 8.2+ here"));
  else jobs.push(() => { const p = shop("phpunit", PHP, []); fs.cpSync(ven, path.join(p, "vendor"), { recursive: true }); return judge("phpunit", p, plain); });
  if (php && ven) jobs.push(async () => {
    const p = shop("phpunit-slow", { "composer.json": "{}", "phpunit.xml": PHP["phpunit.xml"].replace("src/shelf.php", "vendor/autoload.php"),
      "test/SlowTest.php": "<?php\nfinal class SlowTest extends PHPUnit\\Framework\\TestCase {\n  public function test_ends(): void { $this->assertTrue(true); }\n  public function test_never(): void { sleep(600); $this->assertTrue(true); }\n}\n" }, []);
    fs.cpSync(ven, path.join(p, "vendor"), { recursive: true });
    const said = [], out = path.join(p, "out"), R = require(path.join(D, "runners.js")).runnerOf("phpunit", { src: p, dir: p, pkg: ".", work: p, jobs: 1, args: [], env: process.env, real: new Map(), notes: {}, say: (x) => said.push(x) });
    fs.mkdirSync(out);
    const t0 = Date.now(), got = await R.run({ files: null, out, probed: true, plan: new Map([["x\ty", 1]]), limitS: 600, until: t0 + 25000 }), took = Date.now() - t0;
    all("1.65 test review, phpunit: the time asked for ends a round in the middle — what it had answered counts, the test it was in did not notice anything (" + js([took, [...got.values()], said]) + ")", { soon: took < 120000, first: js([...got.values()]) === js(["passed"]), quiet: said.length === 0 });
  });
  if (!works("cargo --version")) skip("1.65 test review: the cargo run: no cargo here");
  else jobs.push(() => judge("cargo", shop("cargo", RUST, []), plain));
  await Promise.all(jobs.map((f) => f()));

  if (php) { // PHP by its own reader
    const dir = path.join(at, "mark-php"), files = { "a.php": `<?php\nnamespace A;\nfinal class B {\n    public function go(string $c): ?string { if (proc_open($c, [], $p) && strlen($c) > 5) { return 'x'; } return $this->proc_open($c) . "{$c}"; }\n    private function proc_open($c): string { return 'a'; }\n    public static function make(): static { return new static; }\n}\n$f = function (): int { return 7; };\n$c = new class { public function d(): bool { return true; } };\nfunction e(?array $a, int $n = 5): string { static $s = 7; try { switch ($n) { case 5: return $a['x'] ?? 'no'; default: return match (true) { $n > 9 => "big", default => $n % 2 === 0 ? "even {$n}" : 'odd' }; } } catch (\\Throwable $t) { return $t->getMessage() ?: 'none'; } }\nfunction rows(): array { $g = function () { yield 1; }; $h = fn() => yield 2; $k = new #[At(5)] class { }; return [$g, $h, $k]; }\nfunction css(string $name, string $value): string { return "$name: $value;"; }\n`, "bad.php": "<?php function (" };
    fs.mkdirSync(dir, { recursive: true });
    for (const [f, s] of Object.entries(files)) fs.writeFileSync(path.join(dir, f), s);
    fs.writeFileSync(path.join(dir, "in.json"), js({ root: dir.split(path.sep).join("/"), files: Object.keys(files), first: 10, packages: [] }));
    let j = { places: [], bad: [] };
    const p = cp.spawnSync(`php "${path.join(D, "mark.php")}" "${path.join(dir, "in.json")}"`, { shell: true, encoding: "utf8" });
    try { j = JSON.parse(p.stdout); } catch { /* the row says it */ }
    const text = fs.readFileSync(path.join(dir, "a.php"), "utf8"), kinds = j.places.map((x) => x.kind + " " + x.name), count = (k) => kinds.filter((x) => x === k).length;
    const lint = works(`php -l "${path.join(dir, "a.php")}"`);
    all("1.65 marks, PHP: functions, answers, conditions, numbers; what it can't read is left and said (" + js(kinds) + ")", {
      valid: /No syntax errors/.test(lint), bad: js(j.bad) === js(["bad.php"]) && fs.readFileSync(path.join(dir, "bad.php"), "utf8") === files["bad.php"], lines: text.split("\n").length === files["a.php"].split("\n").length,
      own: count("fn rows") === 1 && count("answer css") === 1 && text.includes("#[At(5)]") && /function rows\(\): array \{if\(\\__dsp\(\d+\)\)return \[\];/.test(text), seen: j.places.some((x) => x.kind === "seen" && /make/.test(x.name)), kinds: ["fn", "answer", "if", "value", "path"].every((k) => kinds.some((x) => x.startsWith(k + " "))),
      ways: count("path e") === 6 && count("if e") === 1 && text.includes("__dsp_if") && text.includes("int $n = 5") && text.includes("static $s = 7;"),
    });
  }

  { // the command end to end, on what this machine has: the report's place, the three lists, the copy gone; a second call on a stopped one goes on
    const home = path.join(at, "home");
    fs.mkdirSync(home, { recursive: true });
    if (!php || !ven) return skip("1.65 dev-spec test-review end to end: no PHPUnit here");
    const p = path.join(at, "phpunit"), out = path.join(at, "r.md");
    const r = await runAsync(["test-review", "--project", p, "--minutes", "5", "--workers", "2", "--out", out, "--lang", "pt"], { env: { FX_OUTSIDE_TEST: path.join(at, "no.txt") } });
    const md = fs.existsSync(out) ? fs.readFileSync(out, "utf8") : "";
    all("1.65 dev-spec test-review end to end: the lists on screen and in the file, in the project's language, exit 0, the copy removed (" + r.out.slice(-300) + ")", {
      code: r.code === 0, md: /## Podem sair \(1\)[\s\S]*\n- 9 · [^\n]*checks\\_nothing/.test(md), said: /checks_nothing/.test(r.out), nothing: /Nada foi mudado nem apagado/.test(md), gone: JSON.parse((await runAsync(["test-review", "--project", p, "--clear", "--json"])).stdout).removed.length === 0,
    });
  }
};
