"use strict";
// The kit of 15-quality-test-review-*.js: one small shop, written for each runner, whose truth is known, and the row that judges it. The tools
// that are no part of this repository come from DEV_SPEC_TEST_TOOLS, or ~/.dev-spec/test-tools: node_modules (Jest, Vitest, TypeScript) and
// vendor (PHPUnit).

const cp = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const JS = (imports, exp) => ({
  "src/shelf.ts": `${exp ? 'const disk = require("node:fs");' : 'import disk from "node:fs";'}
${exp ? "" : "export "}const LIMIT = 50;
${exp ? "" : "export "}function total(items: number[], pct: number): number {
  if (pct > LIMIT) return -5;
  let sum = 0;
  for (const i of items) sum += i;
  return sum - (sum * pct) / 100;
}
${exp ? "" : "export "}function label(n: number): string { return n + " cm"; }
${exp ? "" : "export "}function nobody(n: number): boolean { return n > 3; }
${exp ? "" : "export "}function wipe(who: string, at: string): boolean {
  if (who !== "me") return false;
  try { disk.unlinkSync(at); } catch { /* said nowhere */ }
  return false;
}
${exp ? "" : "export "}function turn(who: string, go: () => void): void { if (who) go(); }
${exp ? "module.exports = { total, label, nobody, wipe, turn };\n" : ""}`,
  "test/shelf.test.js": `${imports}
test("the sum", () => { expect(total([10, 20], 10)).toBe(27); });
test("the sum, again", () => { expect(total([10, 20], 10)).toBe(27); });
test("the limit", () => { expect(total([100], 50)).toBe(50); expect(total([100], 51)).toBe(-5); });
test("the label", () => { nobody(9); expect(label(3)).toBe("3 cm"); });
test("checks nothing", () => { total([1], 5); label(2); expect(true).toBe(true); });
test("asks nothing", () => { total([1], 5); label(2); });
test("only itself", () => { expect(1 + 1).toBe(2); });
test("writes elsewhere", () => { fs.appendFileSync(process.env.FX_OUTSIDE_TEST, "x"); expect(label(1)).toBe("1 cm"); });
test("red already", () => { expect(label(1)).toBe("no"); });
test("wipes nothing", () => { wipe("you", process.env.FX_OUTSIDE_TEST); expect(1).toBe(1); });
test("waits its turn", async () => { await new Promise((ok) => turn("me", ok)); expect(label(4)).toBe("4 cm"); }, 90000);
`,
});
const PHP = {
  "composer.json": "{}",
  "src/shelf.php": `<?php
function total(array $items, int $pct): int
{
    if ($pct > 50) {
        return -5;
    }
    $sum = 0;
    foreach ($items as $i) { $sum += $i; }
    return $sum - intdiv($sum * $pct, 100);
}
function label(int $n): string { return $n . ' cm'; }
function nobody(int $n): bool { return $n > 3; }
function tell(string $who): bool { if ($who !== 'me') { return false; } return error_log('x', 1, 'a@b.c'); }
`,
  "phpunit.xml": `<?xml version="1.0"?><phpunit bootstrap="src/shelf.php"><testsuites><testsuite name="unit"><directory>test</directory></testsuite></testsuites></phpunit>`,
  "test/ShelfTest.php": `<?php
use PHPUnit\\Framework\\TestCase;
final class ShelfTest extends TestCase
{
    public function test_the_sum(): void { $this->assertSame(27, total([10, 20], 10)); }
    public function test_the_sum_again(): void { $this->assertSame(27, total([10, 20], 10)); }
    public function test_the_limit(): void { $this->assertSame(50, total([100], 50)); $this->assertSame(-5, total([100], 51)); }
    public function test_the_label(): void { nobody(9); $this->assertSame('3 cm', label(3)); }
    public function test_checks_nothing(): void { total([1], 5); label(2); $this->assertTrue(!getenv('DEV_SPEC_PROBE_OUT') || PHP_VERSION_ID >= 80500 || str_starts_with(ini_get('disable_classes'), 'COM,DOTNET')); }
    public function test_asks_nothing(): void { total([1], 5); label(2); $this->expectNotToPerformAssertions(); }
    public function test_reaches_out(): void { $this->assertFalse(@file_get_contents('http://127.0.0.1:9/')); $this->assertSame('1 cm', label(1)); }
    public function test_starts_a_program(): void { exec('echo x', $out); $this->assertSame('1 cm', label(1)); }
    #[PHPUnit\\Framework\\Attributes\\RunInSeparateProcess]
    public function test_in_its_own_process(): void { $this->assertSame('1 cm', label(1)); }
    public function test_only_itself(): void { $this->assertSame(2, 1 + 1); }
    public function test_writes_elsewhere(): void { file_put_contents(getenv('FX_OUTSIDE_TEST'), 'x', FILE_APPEND); $this->assertSame('1 cm', label(1)); }
    public function test_red_already(): void { $this->assertSame('no', label(1)); }
    public function test_tells_nobody(): void { tell('you'); $this->assertTrue(true); }
}
`,
};
const RUST = {
  "Cargo.toml": `[package]\nname = "shop"\nversion = "0.1.0"\nedition = "2021"\n[workspace]\n`,
  "src/main.rs": "fn main() { println!(\"{}\", shop::label(2)); }\n",
  "tests/run.rs": "#[test]\nfn runs_the_program() { let o = std::process::Command::new(env!(\"CARGO_BIN_EXE_shop\")).output().unwrap(); assert!(o.status.success()); }\n",
  "src/lib.rs": `pub fn total(items: &[i32], pct: i32) -> i32 {
    if pct > 50 { return -5; }
    let sum: i32 = items.iter().sum();
    sum - sum * pct / 100
}
pub fn label(n: i32) -> String { format!("{} cm", n) }
pub fn nobody(n: i32) -> bool { n > 3 }
mod short { pub use std::fs::remove_file as gone; }
use short::*;
pub fn wipe(who: &str, at: &str) -> bool { if who != "me" { return false; } gone(at).is_ok() }
pub fn turn(who: &str) -> bool { let (give, take) = std::sync::mpsc::channel(); let kept = give.clone(); if who == "me" { give.send(1).unwrap(); } let r = take.recv().is_ok(); drop(kept); r }
pub fn connect() -> bool { std::net::TcpStream::connect("127.0.0.1:9").is_ok() }
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn the_sum() { assert_eq!(27, total(&[10, 20], 10)); }
    #[test]
    fn the_sum_again() { assert_eq!(27, total(&[10, 20], 10)); }
    #[test]
    fn the_limit() { assert_eq!(50, total(&[100], 50)); assert_eq!(-5, total(&[100], 51)); }
    #[test]
    fn the_label() { nobody(9); assert_eq!("3 cm", label(3)); }
    #[test]
    fn checks_nothing() { total(&[1], 5); label(2); assert!(true); }
    #[test]
    fn asks_nothing() { total(&[1], 5); label(2); }
    #[test]
    fn reaches_out() { connect(); assert_eq!("1 cm", label(1)); }
    #[test]
    fn only_itself() { assert_eq!(2, 1 + 1); }
    #[test]
    fn red_already() { assert_eq!("no", label(1)); }
    #[test]
    fn waits_its_turn() { turn("me"); assert_eq!("4 cm", label(4)); }
    #[test]
    fn wipes_nothing() { wipe("you", &std::env::var("FX_OUTSIDE_TEST").unwrap()); assert!(true); }
}
`,
};

module.exports = ({ all, tmp, require, __dirname }) => {
  const js = JSON.stringify, TR = require(path.join(__dirname, "test-review.js"));
  const tools = process.env.DEV_SPEC_TEST_TOOLS || path.join(os.homedir(), ".dev-spec", "test-tools"), tool = (p) => (fs.existsSync(path.join(tools, p)) ? path.join(tools, p) : null);
  const works = (cmd) => { const r = cp.spawnSync(cmd, { shell: true, encoding: "utf8", timeout: 60000 }); return r.status === 0 ? r.stdout.trim() : ""; };
  const at = path.join(tmp, "runs");
  const snap = (dir) => fs.readdirSync(dir, { recursive: true }).filter((f) => !/node_modules|vendor|\.git\b/.test(f)).sort().map((f) => { const s = fs.statSync(path.join(dir, f)); return s.isDirectory() ? f : f + s.size + s.mtimeMs; }).join("|");

  const shop = (name, files, links) => {
    const p = path.join(at, name);
    for (const [f, s] of Object.entries({ ...files, ".gitignore": "node_modules\nvendor\n" })) { fs.mkdirSync(path.dirname(path.join(p, f)), { recursive: true }); fs.writeFileSync(path.join(p, f), s); }
    for (const [to, from] of links) fs.symlinkSync(from, path.join(p, to), "junction");
    cp.execFileSync("git", ["init", "-q"], { cwd: p });
    return p;
  };
  // the same truth for every runner; words: how it writes the test's name
  const judge = async (runner, p, words) => {
    const outside = path.join(at, runner + "-outside.txt"), before = snap(p), said = [];
    const found = TR.findSuites(p), suite = found.ok && found.suites.find((s) => s.runner === runner);
    if (!suite) return all("1.65 test review, " + runner + ": the suite is found (" + js(found) + ")", { suite: false });
    const o = { src: p, suite, files: found.files, extra: [], args: [], only: null, minutes: 5, jobs: 2, env: { ...process.env, FX_OUTSIDE_TEST: outside }, work: path.join(at, runner + "-work"), say: (x) => said.push(x) };
    if (runner === "cargo") fs.writeFileSync(outside, "x");
    const asked = runner === "cargo" ? (await TR.reviewTests(o)).code : "rust-risk", r = await TR.reviewTests({ ...o, trustCrates: true });
    // (a round is not held by a test that waits for ever, whatever time it gives itself)
    const names = (l) => (l || []).map((e) => words(e.name)).sort(), u = r.unknown || {}, fns = (r.functions || []).map((f) => f.name).sort();
    const got = { remove: names(r.remove), merge: names(r.merge), look: names(r.look), strengthen: names(r.strengthen), outside: names(u.outside), red: (r.tests || {}).red, functions: fns, code: r.code, verdicts: r.verdicts };
    const rust = runner === "cargo";
    all("1.65 test review, " + runner + ": of one small shop, the one test that checks nothing may go, the copy may be merged, what writes elsewhere did so once (as it is, before anything was broken) and is not judged — " + js(got) + (r.ok ? "" : js(said)), {
      ok: r.ok === true && r.done === true, remove: js(got.remove) === js(["checks nothing"]), merge: rust ? got.merge.length === 0 : got.merge.length === 1 && /^the sum/.test(got.merge[0]), look: js(got.look) === js(["only itself"]), strengthen: js(got.strengthen) === js(["asks nothing"]), asked: asked === "rust-risk",
      outside: js(got.outside) === js(rust ? ["reaches out", "runs the program", "wipes nothing"] : runner === "phpunit" ? ["in its own process", "reaches out", "starts a program", "tells nobody"] : ["wipes nothing", "writes elsewhere"]), // (PHP refuses the write and the test goes on: only the user's own folders are said)
      red: got.red === 1, functions: fns.includes("nobody") && !fns.includes("total") && !fns.includes("label"),
      nothing: fs.existsSync(outside) && fs.readFileSync(outside, "utf8") === "x", waits: said.every((x) => x.code !== "round" || x.seconds < 85), all: rust ? !js(u).includes("waits") : true, untouched: snap(p) === before,
    });
    TR.dropWork(path.join(at, runner + "-work"));
  };
  const plain = (n) => n.replace(/^(?:tests::)?(?:ShelfTest::)?(?:test_)?/, "").replace(/_/g, " ").replace("sum, again", "sum again");
  return { at, tools, tool, works, shop, judge, plain, JS, PHP, RUST, TR };
};
