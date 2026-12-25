"use strict";
// dev-spec test-review (1.65) with Jest and Vitest, and the marks of a JS, TSX or Svelte file: skipped without them (test-review-kit.js says where they are looked for).

const fs = require("fs");
const path = require("path");

exports.run = async (T) => {
  const { all, skip, require, __dirname } = T, js = JSON.stringify, D = path.join(__dirname, "test-review");
  const { tool, shop, judge, plain, JS } = require("./tests/test-review-kit.js")(T);
  const nm = tool("node_modules"), jobs = [];
  const deps = (r) => js({ name: "shop", type: r === "vitest" ? "module" : "commonjs", devDependencies: { [r]: "1" } });
  const need = nm ? null : "no Jest / Vitest / TypeScript — npm install --prefix ~/.dev-spec/test-tools jest vitest typescript@5";
  if (need) skip("1.65 test review: the Jest and Vitest runs, the marks of a JS file: " + need); else {
    jobs.push(() => judge("vitest", shop("vitest", { "package.json": deps("vitest"), ...JS('import fs from "node:fs";\nimport { test, expect } from "vitest";\nimport { total, label, nobody, wipe, turn } from "../src/shelf.ts";') }, [["node_modules", nm]]), plain));
    const plainJs = JS('const fs = require("fs");\nconst { total, label, nobody, wipe, turn } = require("../src/shelf.js");', true);
    const bare = Object.fromEntries(Object.entries(plainJs).map(([f, s]) => [f.replace("shelf.ts", "shelf.js"), f.endsWith(".ts") ? s.replace(/: (?:number(?:\[\])?|string|boolean|void|\(\) => void)/g, "") : s]));
    jobs.push(() => judge("jest", shop("jest", { "package.json": deps("jest"), ...bare }, [["node_modules", nm]]), plain));
  }
  if (!need) jobs.push(async () => {
    const wait = (s) => "setTimeout(done, " + s + ")", file = (s) => "test('it ends', (done) => { " + wait(s) + "; }, 900000);\n";
    const p = shop("slow", { "package.json": deps("jest"), "a.test.js": file(1), "b.test.js": file(600000) }, [["node_modules", nm]]), out = path.join(p, "out"), said = [], t0 = Date.now();
    fs.mkdirSync(out);
    const R = require(path.join(D, "runners.js")).runnerOf("jest", { src: p, dir: p, pkg: ".", work: p, jobs: 2, args: [], env: process.env, real: new Map(), notes: {}, say: (x) => said.push(x) });
    await R.run({ files: ["a.test.js"], out, probed: false, limitS: 600 });
    const t1 = Date.now(), lone = t1 - t0, got = await R.run({ files: null, out, probed: false, limitS: 600, until: t1 + 5000 + 3 * lone }), took = Date.now() - t1;
    all("1.65 test review: the time asked for ends a run in the middle, and what it had answered counts (" + js([lone, took, [...got.values()], said]) + ")", { soon: took < 60000 + 4 * lone, first: js([...got.values()]) === js(["passed"]), quiet: said.length === 0 });
  });
  const starts = "beforeAll(() => { try { cp.spawnSync(process.execPath, ['-v']); } catch { /* refused */ } });\ntest('its own', () => {});\n";
  for (const runner of need ? [] : ["jest", "vitest"]) jobs.push(async () => { // what runs between two tests is no test's: the last one's name still stands there
    const text = "const g = globalThis;\ntest('one', () => { g.__dsp(1, g); });\ndescribe('d', () => {\n  beforeAll(() => { g.__dsp(2, g); });\n  beforeEach(() => { g.__dsp(3, g); });\n  test('two', () => { g.__dsp(4, g); });\n});\nafterAll(() => { g.__dsp(5, g); });\n";
    const p = shop("between-" + runner, { "package.json": deps(runner), "a.test.js": (runner === "vitest" ? "import { test, describe, beforeAll, beforeEach, afterAll } from 'vitest';\n" : "") + text,
      "b.test.js": runner === "vitest" ? "import { test, beforeAll } from 'vitest';\nimport cp from 'node:child_process';\n" + starts : "const cp = require('child_process');\n" + starts }, [["node_modules", nm]]), out = path.join(p, "out"), said = {}, X = require(path.join(D, "runners.js"));
    fs.mkdirSync(out);
    await X.runnerOf(runner, { src: p, dir: p, pkg: ".", work: p, jobs: 1, args: [], env: process.env, real: new Map(), notes: {}, say() {} }).run({ files: null, out, probed: true, limitS: 300 });
    const stopped = [];
    X.readHits(out, { place(k, id) { said[id] = X.splitKey(k)[1]; }, way() {}, fence(k, what) { stopped.push(path.basename(X.splitKey(k)[0]), what.slice(0, 5)); } });
    all("1.65 the probe, " + runner + ": what a beforeAll or an afterAll runs is no test's (Jest: after the last test it is no set-up either), a beforeEach's is its test's; a file that starts a program before any mark is the one stopped, never the one before (" + js([said, stopped]) + ")", { it: js(said) === js({ 1: "one", 2: "", 3: "d two", 4: "d two", ...(runner === "jest" ? {} : { 5: "" }) }), stopped: js(stopped) === js(runner === "jest" ? ["b.test.js", "start"] : []) }); // (Vitest: a process of its own, where nothing was broken yet)
  });
  await Promise.all(jobs.map((f) => f()));

  if (nm) { // JS by its parser: every mark leaves a file that says the same, and a mark asked for changes one thing
    const ts = require(path.join(nm, "typescript")), { markJs } = require(path.join(D, "mark-js.js"));
    const mark = (file, text) => { let id = 0; return markJs(ts, file, text, () => ++id); };
    const src = `"use strict";\nclass Base {}\nclass A extends Base { constructor() { super(); this.n = 2; } get size() { return this.n; } }\nconst f = (a, b) => a > 3 && !b ? [a] : null;\nfunction* g() { yield 7; }\nconst o = { async h(x = 5) { return x; } };\nfunction k(v) { try { switch (v) { case null: return v ?? 9; default: throw v; } } catch (e) { return e || "none"; } }\nmodule.exports = { A, f, g, o, k };\n`;
    const r = mark("a.js", src), kinds = (p) => p.kind + " " + p.name;
    const load = (on) => { const m = { exports: {} }; Object.assign(globalThis, { __dsp: (id) => id === on, __dspIf: (id, v) => (id === on ? !v : v), __dspOut: (id, v) => (id !== on ? v : Array.isArray(v) ? v.slice(1) : v + 1) }); try { new Function("module", r.text)(m); const e = m.exports; return js([new e.A().size, e.f(4, false), e.f(4, true), e.f(3, false), [...(e.g() || [])], e.k(null), e.k(3)]); } catch (e) { return e.message; } finally { for (const k of ["__dsp", "__dspIf", "__dspOut"]) delete globalThis[k]; } };
    const asIs = load(-1), other = r.places.filter((p) => !["seen", "path", "file"].includes(p.kind) && !/^h|^$/.test(p.name)).map((p) => [kinds(p), load(p.id)]).filter(([, v]) => v === asIs);
    all("1.65 marks, JS: nothing asked, the same answers; each place broken alone changes them (" + js(other) + "); a line stays a line", {
      same: asIs === js([2, [4], null, null, [7], 9, 3]), each: other.length === 0, lines: r.text.split("\n").slice(0, src.split("\n").length - 1).every((l, i) => l.includes(src.split("\n")[i].slice(0, 8))),
      kinds: ["seen A.constructor", "fn A.size", "answer A.size", "fn f", "answer f", "if f", "value f", "fn g", "path k", "file "].every((k) => r.places.some((p) => kinds(p) === k)), sum: !r.places.some((p) => p.kind === "answer" && p.name === "g"),
    });
    const field = mark("a.ts", "class A { most = 50; list = [1]; static s = 3; declare d: number; box = {}; }\n"), of = (n) => field.places.filter((p) => p.name === n).map((p) => p.kind);
    all("1.65 marks, JS: a field's first value is an answer of its class — never a static one, a function or an object", { most: js(of("A.most")) === js(["answer", "value"]), list: js(of("A.list")) === js(["answer"]), not: !field.places.some((p) => p.kind === "answer" && !/most|list/.test(p.name)) });
    const sv = `<script lang="ts">\n  let { n }: { n: number } = $props();\n  function go() { n = 4; }\n</script>\n<!-- {#if never} -->\n{#if n > 2 && open}<b class:on={n} title={n} disabled={!n} onclick={go}>x</b>{:else if n}y{/if}\n<style> a { color: red } </style>\n`;
    const m = mark("a.svelte", sv);
    all("1.65 marks, Svelte: the script's functions, and what the markup shows, turns on or off — never a comment or a style", {
      kinds: js(m.places.filter((p) => p.line === 6).map((p) => p.kind).sort()) === js(["if", "if", "if", "if", "path", "value", "value"]), script: m.places.some((p) => p.kind === "fn" && p.name === "go" && p.line === 3),
      kept: m.text.includes("<!-- {#if never} -->") && m.text.includes("title={n}") && m.text.endsWith("<style> a { color: red } </style>\n"), tsx: mark("a.tsx", "const x = <a hidden={p}>{q && <b/>}</a>;").places.filter((p) => p.kind === "if").length === 2, broken: mark("b.js", "function (") === null,
    });
  }
};
