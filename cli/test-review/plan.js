"use strict";

/**
 * The pure part of the test review (1.65): which place of the code is broken next for each test, and one verdict per test.
 *
 * Every test has its OWN broken place in a run (the probe asks which test is running), so one run of the suite tries one
 * place per test. What is asked, in this order:
 *   1. does the test notice?         ALL of what it runs broken at once: a test that stays green then is most likely useless, and one
 *                                    run of the suite finds them all, so they come first however little time there is. Then one place
 *                                    at a time, the ones fewest tests share first (what it is there for): `want` of them, twice as many
 *                                    when it notices none, and many more of a test that stayed green with all: only one that stays green
 *                                    with each and with all is silent. While there are such, a run is of their files alone: a few files
 *                                    take seconds where the whole suite takes minutes
 *   2. would another notice instead? what this test noticed, broken for the two tests most like it; and before "it repeats" is
 *                                    said, the numbers and comparisons it runs too: the functions alone say that a test of the
 *                                    limit and a test of the usual case are the same. Only of a test that goes the same way through
 *                                    the code: every place, every yes and no of a condition or an answer, and what ran more than once
 *   3. does anybody miss it?         the rest of the tests that run a function one test already left broken in silence
 * A place: { id, kind: "fn" (a named function that answers nothing) | "answer" (that answers something else: a test that a wrong
 * date is refused never misses a function that says no to all) | "inner" (one without a name) | "if" (a condition) | "value" (a
 * comparison, a number) | "seen", "path" (never broken: it has no safe empty answer; a `case`, a `catch` was reached) | "file" (the module was loaded), name, file, line }.
 */

const BREAKS = { fn: 0, answer: 1, inner: 2, if: 3 }; // what is broken first, in this order
const ALL = 4294967295; // in a plan: every place at once (the probes know it)
const TWINS = 2;       // the tests like this one that are asked
const VALUES = 6;      // the numbers and comparisons that tell two of them apart
const SHARED_MAX = 12; // a function more tests than this run is not asked of all of them
const SILENT_MIN = 3;  // fewer places tried (and more to try) is no verdict
const DEEPER = 6;      // times `want`: the places tried before a test is called silent
const fileOf = (t) => t.slice(0, t.indexOf("\t"));

class Review {
  // tests: ["<file>\t<name>"] · covers: Map(test → Set(place id)) · places: Map(id → place) · opts.ways: Map(test → Set(what it did there))
  constructor(tests, covers, places, opts) {
    this.tests = tests;
    this.covers = covers;
    this.places = places;
    this.want = (opts && opts.want) || 4;
    this.ways = (opts && opts.ways) || new Map();
    this.known = new Map(tests.map((t) => [t, new Map()]));
    this.by = new Map(); // a place → the tests that run it
    this.red = new Map();
    this.green = new Map();
    this.all = new Map(); // with everything broken: true (it noticed) | false
    this.lost = new Map();
    this.stopped = new Set(); // the fence stopped it with something broken
    this.compares = [...places.values()].some((p) => p.kind === "value"); // no such marks (Rust): two tests are never called the same
    const can = this.can = new Map(), values = this.values = new Map(); // what of a test's reach can be broken
    for (const t of tests) {
      this.red.set(t, new Set());
      this.green.set(t, new Set());
      const ids = [...(covers.get(t) || [])];
      can.set(t, ids.filter((id) => places.get(id).kind in BREAKS));
      values.set(t, ids.filter((id) => places.get(id).kind === "value"));
      for (const id of [...can.get(t), ...values.get(t)]) {
        if (!this.by.has(id)) this.by.set(id, []);
        this.by.get(id).push(t);
      }
    }
    const rank = (id) => BREAKS[places.get(id).kind] || 0, few = (a, b) => this.by.get(a).length - this.by.get(b).length || rank(a) - rank(b) || a - b;
    this.order = new Map(tests.map((t) => [t, [...can.get(t)].sort(few)]));
    for (const t of tests) values.set(t, values.get(t).sort(few));
  }

  tried(t, id) { return id === ALL ? this.all.has(t) : this.red.get(t).has(id) || this.green.get(t).has(id); }
  answer(t, id, red) { if (id === ALL) this.all.set(t, red); else (red ? this.red : this.green).get(t).add(id); }

  // Does u go everywhere t goes?
  sameWay(t, u) {
    const known = this.known.get(t);
    if (!known.has(u)) {
      const all = (m, of) => { const a = m.get(t), b = m.get(u); return !a || (!!b && [...a].every((x) => b.has(x) || (of && this.places.get(x).kind === "file"))); };
      known.set(u, all(this.covers, true) && all(this.ways));
    }
    return known.get(u);
  }

  // The tests that go everywhere t goes, the most alike first: its own file's (two tests are merged inside one file),
  // then the ones whose reach is nearest to its own.
  likes(t) {
    let set = null;
    for (const id of this.red.get(t)) {
      const s = new Set(this.by.get(id));
      set = set ? new Set([...set].filter((u) => s.has(u))) : s;
    }
    if (!set) return [];
    set.delete(t);
    const far = (u) => Math.abs(this.covers.get(u).size - this.covers.get(t).size);
    const away = (u) => (fileOf(u) === fileOf(t) ? 0 : 1);
    return [...set].filter((u) => this.sameWay(t, u)).sort((a, b) => away(a) - away(b) || far(a) - far(b)).slice(0, TWINS);
  }

  // The next run: Map(test → the place broken for it | ALL), empty when nothing is left to ask. `taken`: Map(test → Set(id)) of the
  // runs going on at the same time.
  next(taken) {
    const plan = new Map();
    const held = (t) => (taken && taken.get(t)) || new Set();
    const busy = (t, id) => this.tried(t, id) || held(t).has(id);
    const put = (t, id) => { if (!plan.has(t) && !busy(t, id)) plan.set(t, id); };
    if (!this.second) {
      for (const t of this.tests) {
        if (!this.can.get(t).length) continue;
        if (!busy(t, ALL)) { plan.set(t, ALL); continue; }
        if (!this.all.has(t)) continue; // the answer is on its way
        const reds = this.red.get(t).size, asked = reds + this.green.get(t).size + held(t).size;
        const most = reds ? this.want : this.want * (this.all.get(t) ? 2 : DEEPER), id = asked < most ? this.order.get(t).find((x) => !busy(t, x)) : undefined;
        if (id !== undefined) plan.set(t, id);
      }
      // the ones that may be useless first, with whoever else is in their files; every run of one round is about the same files
      if (!taken) { const quiet = [...plan.keys()].filter((t) => this.all.get(t) === false); this.about = quiet.length ? new Set(quiet.map(fileOf)) : null; }
      if (this.about) for (const t of [...plan.keys()]) if (!this.about.has(fileOf(t))) plan.delete(t);
      if (plan.size || taken) return plan;
      this.second = true;
    }
    for (const t of this.tests) {
      if (this.alone(t)) continue;
      const reds = [...this.red.get(t)];
      for (const u of this.likes(t)) {
        if (reds.some((x) => this.green.get(u).has(x))) continue; // u already missed one: it can't stand in for t
        const id = reds.find((x) => !busy(u, x)), more = this.values.get(t).slice(0, VALUES).find((x) => !busy(t, x));
        if (id !== undefined) { put(u, id); break; }
        if (this.compares && more !== undefined) { put(t, more); break; }
        if (reds.every((x) => this.red.get(u).has(x))) break; // u stands in for it
      }
    }
    for (const [id, ts] of this.by) {
      if (!this.isFunction(id) || ts.length > SHARED_MAX) continue;
      if (ts.some((t) => this.green.get(t).has(id)) && !ts.some((t) => this.red.get(t).has(id))) for (const t of ts) put(t, id);
    }
    return plan;
  }

  // results: Map(test → true when it went red). A test that gave no result is asked the same thing once more, then not again; one the
  // fence stopped (`stopped`: Set) never again: what it would have done with that place broken can't be seen.
  record(plan, results, stopped) {
    for (const [t, id] of plan) {
      if (results.has(t)) { this.answer(t, id, results.get(t)); continue; }
      const k = t + "\t" + id, held = !!stopped && stopped.has(t);
      if (held) this.stopped.add(t);
      if (held || this.lost.has(k)) {
        if (id === ALL) this.all.set(t, true); // it did not end: that is no silence
        else for (const m of [this.order, this.values]) m.set(t, m.get(t).filter((x) => x !== id));
      }
      this.lost.set(k, true);
    }
  }

  isFunction(id) { const k = this.places.get(id).kind; return k === "fn" || k === "inner"; }
  // t noticed something every other test that runs it left broken in silence
  alone(t) { return [...this.red.get(t)].some((id) => this.by.get(id).every((u) => u === t || this.green.get(u).has(id))); }
  // nobody noticed it, and every test that runs it was asked
  missedBy(id) { const ts = this.by.get(id); return !!ts && ts.every((t) => this.green.get(t).has(id)); }

  // keeps (the only one to notice something) · notices · repeated (another test noticed all it did) · silent · no-code · not-judged
  verdict(t) {
    const can = this.can.get(t), red = [...this.red.get(t)], green = [...this.green.get(t)].filter((id) => this.places.get(id).kind !== "value"), tried = red.length + green.length;
    const r = (verdict, more) => ({ verdict, runs: can.length, tried, noticed: red.length, ...more });
    if (![...(this.covers.get(t) || [])].some((id) => this.places.get(id).kind !== "file")) return r("no-code");
    if (!red.length && this.stopped.has(t)) return r("not-judged", { stopped: true });
    if (!red.length) {
      if (this.all.get(t)) return r(tried >= can.length ? "notices" : "not-judged", { rough: true }); // red with everything broken: it says something
      if (!this.all.has(t) || tried < Math.min(this.want * DEEPER, can.length)) return r("not-judged");
      return r("silent", { missed: green.filter((id) => this.missedBy(id)), seen: [...this.covers.get(t)].some((id) => this.places.get(id).kind === "seen") });
    }
    if (this.alone(t)) return r("keeps");
    const compared = this.compares && this.values.get(t).slice(0, VALUES).every((id) => this.tried(t, id));
    const twin = compared && red.length >= Math.min(this.want - 1, SILENT_MIN) ? this.likes(t).find((u) => red.every((id) => this.red.get(u).has(id))) : null;
    return twin ? r("repeated", { by: twin }) : r("notices");
  }

  // The functions every test that runs them left broken in silence.
  missed() {
    return [...this.by].filter(([id]) => this.isFunction(id) && this.missedBy(id)).map(([id, ts]) => ({ ...this.places.get(id), tests: ts }));
  }
}

module.exports = { Review, ALL };
